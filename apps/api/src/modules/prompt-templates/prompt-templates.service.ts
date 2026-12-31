import { accessibleBy } from '@casl/prisma';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';

import { CaslAbilityFactory } from '../../casl/casl-ability.factory.js';
import { CaslAction } from '../../casl/casl-action.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import { resolveRepositoryAccess } from '../../casl/repository-access.js';
import { type Prisma, PromptTemplateKind } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../auth/types.js';
import type { PromptTemplateDto } from './prompt-template.dto.js';
import {
  builtInPrompts,
  promptPlaceholders,
  renderPrompt,
  requiredPlaceholders,
  validatePrompt,
} from './prompt-text.js';

const globalScope = 'global';

/**
 * Name placeholders the way a user writes them.
 *
 * @param names - Names without braces.
 * @returns A list for a message.
 */
function describePlaceholders(names: string[]): string {
  return names.map(/** Projects each entry. */ (name) => `{{${name}}}`).join(', ');
}

const exampleValues = {
  branch: 'repovio/issue-42-1a2b3c4d',
  feedback: 'Split the second task, and describe how existing data is migrated.',
  issue: {
    body: 'Orders cannot be exported. Add an export as CSV with the current filters.',
    number: '42',
    title: 'Export orders as CSV',
    url: 'https://github.com/owner/repository/issues/42',
  },
  repository: 'owner/repository',
};

/** Manages the texts that Repovio hands to an agent, globally and per repository. */
@Injectable()
export class PromptTemplatesService {
  /**
   * Initialize PromptTemplatesService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   * @param abilities - Factory for role- and membership-aware CASL abilities.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilities: CaslAbilityFactory,
  ) {}

  /**
   * Describe the prompts of one scope.
   *
   * @param user - Authenticated user.
   * @param repositoryId - Repository, or undefined for the global prompts.
   * @returns One prompt per kind of agent task.
   * @throws ForbiddenException - The user must not change prompts of this scope.
   * @throws NotFoundException - The repository does not exist or is not visible.
   */
  async list(user: AuthenticatedUser, repositoryId?: string): Promise<PromptTemplateDto[]> {
    await this.assertAccess(user, repositoryId);
    const templates = await this.prisma.promptTemplate.findMany({
      include: { updatedByUser: { select: { username: true } } },
      where: { scopeKey: { in: [globalScope, repositoryId ?? globalScope] } },
    });
    return Object.values(PromptTemplateKind).map(
      /** Projects each entry. */ (kind) => {
        const [global, repository] = [globalScope, repositoryId].map(
          /** Projects each entry. */ (scopeKey) =>
            templates.find(
              /** Finds the matching entry. */ (template) => template.kind === kind && template.scopeKey === scopeKey,
            ),
        );
        const effective = repository ?? global;
        return {
          body: effective?.body ?? builtInPrompts[kind],
          inheritedBody: (repositoryId && global?.body) || builtInPrompts[kind],
          kind,
          placeholders: [...promptPlaceholders[kind]],
          requiredPlaceholders: [...requiredPlaceholders[kind]],
          source: repository ? 'REPOSITORY' : global ? 'GLOBAL' : 'BUILT_IN',
          updatedAt: effective?.updatedAt.toISOString() ?? null,
          updatedByUsername: effective?.updatedByUser?.username ?? null,
        };
      },
    );
  }

  /**
   * Store the text of one prompt. Tasks that already exist keep their text.
   *
   * @param user - Authenticated user.
   * @param kind - Kind of agent task.
   * @param body - New text.
   * @param repositoryId - Repository, or undefined for the global prompt.
   * @returns A promise that resolves when the text is stored.
   * @throws ForbiddenException - The user must not change prompts of this scope.
   * @throws NotFoundException - The repository does not exist or is not visible.
   * @throws BadRequestException - A placeholder is unknown or missing.
   */
  async update(user: AuthenticatedUser, kind: PromptTemplateKind, body: string, repositoryId?: string): Promise<void> {
    await this.assertAccess(user, repositoryId);
    this.assertPlaceholders(kind, body);
    const scopeKey = repositoryId ?? globalScope;
    const data = { body, updatedByUserId: user.id };
    await this.prisma.promptTemplate.upsert({
      create: { ...data, kind, repositoryId, scopeKey },
      update: data,
      where: { kind_scopeKey: { kind, scopeKey } },
    });
  }

  /**
   * Remove the changed text of one prompt, so that the text of the next wider scope applies.
   *
   * @param user - Authenticated user.
   * @param kind - Kind of agent task.
   * @param repositoryId - Repository, or undefined for the global prompt.
   * @returns A promise that resolves when no changed text exists.
   * @throws ForbiddenException - The user must not change prompts of this scope.
   * @throws NotFoundException - The repository does not exist or is not visible.
   */
  async reset(user: AuthenticatedUser, kind: PromptTemplateKind, repositoryId?: string): Promise<void> {
    await this.assertAccess(user, repositoryId);
    await this.prisma.promptTemplate.deleteMany({ where: { kind, scopeKey: repositoryId ?? globalScope } });
  }

  /**
   * Show a text with the values of an example issue.
   *
   * @param kind - Kind of agent task.
   * @param body - Text of the template.
   * @returns The complete prompt.
   * @throws BadRequestException - A placeholder is unknown or missing.
   */
  preview(kind: PromptTemplateKind, body: string): string {
    this.assertPlaceholders(kind, body);
    return renderPrompt(body, exampleValues);
  }

  /**
   * Find the text for a new task of a repository.
   *
   * @param client - Database client or running transaction.
   * @param kind - Kind of agent task.
   * @param repositoryId - Repository of the task.
   * @returns The text of the repository, the global text, or the built-in text.
   */
  async resolve(client: Prisma.TransactionClient, kind: PromptTemplateKind, repositoryId: string): Promise<string> {
    const templates = await client.promptTemplate.findMany({
      where: { kind, scopeKey: { in: [globalScope, repositoryId] } },
    });
    const template =
      templates.find(/** Finds the matching entry. */ ({ scopeKey }) => scopeKey === repositoryId) ?? templates[0];
    return template?.body ?? builtInPrompts[kind];
  }

  /**
   * Refuse texts that would reach the agent with a wrong or missing placeholder.
   *
   * @param kind - Kind of agent task.
   * @param body - Text of the template.
   * @returns No return value.
   * @throws BadRequestException - A placeholder is unknown or missing.
   */
  private assertPlaceholders(kind: PromptTemplateKind, body: string): void {
    const { missing, unknown } = validatePrompt(kind, body);
    if (unknown.length > 0) throw new BadRequestException(`Unknown placeholders: ${describePlaceholders(unknown)}.`);
    if (missing.length > 0) throw new BadRequestException(`Missing placeholders: ${describePlaceholders(missing)}.`);
  }

  /**
   * Require the right to change the prompts of a scope.
   *
   * @param user - Authenticated user.
   * @param repositoryId - Repository, or undefined for the global prompts.
   * @returns A promise that resolves when the user has the right.
   * @throws ForbiddenException - The user is no system administrator, or does not manage the repository.
   * @throws NotFoundException - The repository does not exist or is not visible.
   */
  private async assertAccess(user: AuthenticatedUser, repositoryId?: string): Promise<void> {
    if (!repositoryId) {
      if (user.role !== 'SYSTEM_ADMIN') throw new ForbiddenException('System administrator access is required.');
      return;
    }
    const memberships = user.role === 'SYSTEM_ADMIN' ? [] : await resolveRepositoryAccess(this.prisma, user.id);
    const ability = this.abilities.createForUser(user, memberships);
    for (const action of [CaslAction.Update, CaslAction.Read]) {
      if (!ability.can(action, CaslSubject.Repository)) continue;
      const accessible = accessibleBy(ability, action).ofType(CaslSubject.Repository as never);
      const repository = await this.prisma.repository.findFirst({
        select: { id: true },
        where: { AND: [{ id: repositoryId }, accessible as Prisma.RepositoryWhereInput] },
      });
      if (repository && action === CaslAction.Update) return;
      if (repository) throw new ForbiddenException('Repository manager access is required.');
    }
    throw new NotFoundException('Repository not found.');
  }
}
