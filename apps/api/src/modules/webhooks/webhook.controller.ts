import {
  BadRequestException,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  VERSION_NEUTRAL,
  Version,
  type RawBodyRequest,
} from '@nestjs/common';
import { ApiAcceptedResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';

import type { ProviderType } from '../../generated/prisma/client.js';
import { GitHubAppWebhookService } from './github-app-webhook.service.js';
import { OrganizationWebhookService } from './organization-webhook.service.js';
import { WebhookService, type WebhookAcceptance } from './webhook.service.js';

/** Accepts signed GitHub, GitLab, Forgejo, and Gitea webhook deliveries. */
@ApiTags('webhooks')
@Controller('webhooks')
export class WebhookController {
  /**
   * Initialize WebhookController with its required dependencies.
   *
   * @param webhooks - Service verifying and durably accepting provider webhooks.
   * @param githubApp - Central App webhook verification and lifecycle handling.
   * @param organizationWebhooks - Central organization and GitLab group delivery verification.
   */
  constructor(
    private readonly webhooks: WebhookService,
    private readonly githubApp: GitHubAppWebhookService,
    private readonly organizationWebhooks: OrganizationWebhookService,
  ) {}

  /**
   * Accept a signed organization or GitLab group webhook.
   * @param webhookId - Local configuration selecting provider, namespace, and connection.
   * @param request - Raw provider request preserved for signature verification.
   * @returns Durable asynchronous acceptance.
   * @throws BadRequestException - The raw body is missing or malformed.
   * @throws UnauthorizedException - Configuration or signature validation failed.
   * @throws Error - Verification or durable processing fails.
   */
  @Post('organization/:webhookId')
  @HttpCode(202)
  @Version(['1', VERSION_NEUTRAL])
  @ApiOperation({ summary: 'Accept a signed organization or GitLab group webhook' })
  @ApiParam({ name: 'webhookId', format: 'uuid' })
  @ApiAcceptedResponse({ description: 'The organization delivery was durably accepted.' })
  organization(
    @Param('webhookId', new ParseUUIDPipe()) webhookId: string,
    @Req() request: RawBodyRequest<FastifyRequest>,
  ): Promise<WebhookAcceptance> {
    if (!request.rawBody) throw new BadRequestException('The webhook request body is required.');
    return this.organizationWebhooks.receive(webhookId, { headers: request.headers, payload: request.rawBody });
  }

  /**
   * Accept a central signed GitHub App delivery.
   * @param request - Unmodified raw request and provider headers.
   * @returns Durable delivery acceptance.
   * @throws BadRequestException - Raw body is missing or malformed.
   * @throws UnauthorizedException - Signature verification failed.
   */
  @Post('github-app')
  @HttpCode(202)
  @Version(['1', VERSION_NEUTRAL])
  @ApiOperation({ summary: 'Accept a signed GitHub App delivery' })
  @ApiAcceptedResponse({ description: 'The App delivery was durably accepted.' })
  githubAppDelivery(@Req() request: RawBodyRequest<FastifyRequest>): Promise<WebhookAcceptance> {
    if (!request.rawBody) throw new BadRequestException('The webhook request body is required.');
    return this.githubApp.receive({ headers: request.headers, payload: request.rawBody });
  }

  /**
   * Accept a signed GitHub webhook delivery.
   *
   * @param repositoryId - Local identifier of the tracked repository.
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @returns The webhook acceptance result, including duplicate and synchronization scheduling state.
   * @throws BadRequestException - The webhook request body is required.
   * @throws UnauthorizedException - When the account or signature cannot be verified.
   * @throws Error - When no adapter is registered for the requested provider type.
   */
  @Post('github/:repositoryId')
  @HttpCode(202)
  @Version(['1', VERSION_NEUTRAL])
  @ApiOperation({ summary: 'Accept a signed GitHub webhook delivery' })
  @ApiParam({ name: 'repositoryId', format: 'uuid' })
  @ApiAcceptedResponse({ description: 'The delivery was accepted for asynchronous synchronization.' })
  github(
    @Param('repositoryId', ParseUUIDPipe) repositoryId: string,
    @Req() request: RawBodyRequest<FastifyRequest>,
  ): Promise<WebhookAcceptance> {
    return this.receive('GITHUB', repositoryId, request);
  }

  /**
   * Accept a signed GitLab webhook delivery.
   *
   * @param repositoryId - Local identifier of the tracked repository.
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @returns The webhook acceptance result, including duplicate and synchronization scheduling state.
   * @throws BadRequestException - The webhook request body is required.
   * @throws UnauthorizedException - When the account or signature cannot be verified.
   * @throws Error - When no adapter is registered for the requested provider type.
   */
  @Post('gitlab/:repositoryId')
  @HttpCode(202)
  @Version(['1', VERSION_NEUTRAL])
  @ApiOperation({ summary: 'Accept a signed GitLab webhook delivery' })
  @ApiParam({ name: 'repositoryId', format: 'uuid' })
  @ApiAcceptedResponse({ description: 'The delivery was accepted for asynchronous synchronization.' })
  gitlab(
    @Param('repositoryId', ParseUUIDPipe) repositoryId: string,
    @Req() request: RawBodyRequest<FastifyRequest>,
  ): Promise<WebhookAcceptance> {
    return this.receive('GITLAB', repositoryId, request);
  }

  /**
   * Accept a signed Forgejo webhook delivery.
   *
   * @param repositoryId - Local identifier of the tracked repository.
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @returns The webhook acceptance result, including duplicate and synchronization scheduling state.
   * @throws BadRequestException - The webhook request body is required.
   * @throws UnauthorizedException - When the account or signature cannot be verified.
   * @throws Error - When no adapter is registered for the requested provider type.
   */
  @Post('forgejo/:repositoryId')
  @HttpCode(202)
  @Version(['1', VERSION_NEUTRAL])
  @ApiOperation({ summary: 'Accept a signed Forgejo webhook delivery' })
  @ApiParam({ name: 'repositoryId', format: 'uuid' })
  @ApiAcceptedResponse({ description: 'The delivery was accepted for asynchronous synchronization.' })
  forgejo(
    @Param('repositoryId', ParseUUIDPipe) repositoryId: string,
    @Req() request: RawBodyRequest<FastifyRequest>,
  ): Promise<WebhookAcceptance> {
    return this.receive('FORGEJO', repositoryId, request);
  }

  /**
   * Accept a signed Gitea webhook delivery.
   *
   * @param repositoryId - Local identifier of the tracked repository.
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @returns The webhook acceptance result, including duplicate and synchronization scheduling state.
   * @throws BadRequestException - The webhook request body is required.
   * @throws UnauthorizedException - When the account or signature cannot be verified.
   * @throws Error - When no adapter is registered for the requested provider type.
   */
  @Post('gitea/:repositoryId')
  @HttpCode(202)
  @Version(['1', VERSION_NEUTRAL])
  @ApiOperation({ summary: 'Accept a signed Gitea webhook delivery' })
  @ApiParam({ name: 'repositoryId', format: 'uuid' })
  @ApiAcceptedResponse({ description: 'The delivery was accepted for asynchronous synchronization.' })
  gitea(
    @Param('repositoryId', ParseUUIDPipe) repositoryId: string,
    @Req() request: RawBodyRequest<FastifyRequest>,
  ): Promise<WebhookAcceptance> {
    return this.receive('GITEA', repositoryId, request);
  }

  /**
   * Require a raw webhook body and delegate signature verification and durable acceptance.
   *
   * @param providerType - Provider implementation selected for the operation.
   * @param repositoryId - Local identifier of the tracked repository.
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @returns The webhook acceptance result, including duplicate and synchronization scheduling state.
   * @throws BadRequestException - The webhook request body is required.
   * @throws UnauthorizedException - When the account or signature cannot be verified.
   * @throws Error - When no adapter is registered for the requested provider type.
   */
  private receive(
    providerType: ProviderType,
    repositoryId: string,
    request: RawBodyRequest<FastifyRequest>,
  ): Promise<WebhookAcceptance> {
    if (!request.rawBody) throw new BadRequestException('The webhook request body is required.');
    return this.webhooks.receive(providerType, repositoryId, {
      headers: request.headers,
      payload: request.rawBody,
    });
  }
}
