import { z } from "zod";

/**
 * A list without the items that cannot be read, so that one malformed item does not take
 * all the others along. Where not one of several can, it is the list that is malformed.
 */
export function listOfReadable<Schema extends z.ZodType>(schema: Schema) {
  return z.array(z.unknown()).transform((items, context): z.output<Schema>[] => {
    const readable: z.output<Schema>[] = [];
    const failures: { id: unknown; issues: z.core.$ZodIssue[] }[] = [];
    for (const item of items) {
      const { data, error } = schema.safeParse(item);
      if (error) failures.push({ id: (item as { id?: unknown } | null)?.id, issues: error.issues });
      else readable.push(data as z.output<Schema>);
    }
    if (readable.length === 0 && failures.length > 1) {
      context.addIssue({ code: "custom", message: `None of ${failures.length} items could be read. The first: ${JSON.stringify(failures[0])}` });
      return z.NEVER;
    }
    if (failures.length > 0) console.error(`${failures.length} of ${items.length} items could not be read and are left out.`, JSON.stringify(failures));
    return readable;
  });
}
