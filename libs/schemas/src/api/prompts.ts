import { z } from 'zod';

/** Kinds of agent tasks that have their own prompt. */
export const promptKinds = ['PLAN', 'IMPLEMENT', 'REQUEST_CHANGES'] as const;

/** Scopes that can provide the text of a prompt. */
export const promptSources = ['BUILT_IN', 'GLOBAL', 'REPOSITORY'] as const;

/** Longest text of a prompt. */
export const maximumPromptLength = 20_000;

const bodySchema = z
  .string()
  .max(maximumPromptLength)
  .refine(
    /** Refuses a text without visible characters. */ (body) => body.trim() !== '',
    'The text must not be empty.',
  );

/** Repository whose prompts are requested. */
export const ApiPromptScopeSchema = z.strictObject({
  repositoryId: z.uuid().optional().meta({ description: 'Without a repository, the global prompts are used.' }),
});

/** Kind of agent task in the path of a request. */
export const ApiPromptKindSchema = z.strictObject({ kind: z.enum(promptKinds) });

/** Changed text of a prompt. */
export const ApiUpdatePromptTemplateSchema = z.strictObject({ body: bodySchema });

/** Text that is shown with the values of an example issue. */
export const ApiPreviewPromptSchema = z.strictObject({ kind: z.enum(promptKinds), body: bodySchema });

/** Complete prompt for an example issue. */
export const ApiPromptPreviewSchema = z.strictObject({ prompt: z.string() });

/** Prompt of one kind of agent task in one scope. */
export const ApiPromptTemplateSchema = z.strictObject({
  kind: z.enum(promptKinds),
  body: z.string().meta({ description: 'Text that the next task uses.' }),
  inheritedBody: z.string().meta({ description: 'Text that applies after a reset.' }),
  source: z.enum(promptSources).meta({ description: 'Scope that provides the text.' }),
  placeholders: z.array(z.string()).meta({ description: 'Names that can be used between double braces.' }),
  requiredPlaceholders: z.array(z.string()).meta({ description: 'Placeholders that the text must contain.' }),
  updatedAt: z.iso.datetime({ offset: true }).nullable().meta({ description: 'Null for a built-in text.' }),
  updatedByUsername: z.string().nullable(),
});

/** Kind of agent task that has its own prompt. */
export type PromptKind = (typeof promptKinds)[number];
/** Scope that provides the text of a prompt. */
export type PromptSource = (typeof promptSources)[number];
/** Prompt of one kind of agent task in one scope. */
export type PromptTemplate = z.infer<typeof ApiPromptTemplateSchema>;
