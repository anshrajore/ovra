import { NodeDefinitionSchema } from "./schema";
import { NodeDefinition } from "./types";
import { getLatestVersion, getSupportedVersions } from "./versioning";

export class NodeRegistrationError extends Error {
  public readonly nodeName: string;
  public readonly issues: unknown[];

  constructor(nodeName: string, message: string, issues: unknown[] = []) {
    super(`Invalid NodeDefinition "${nodeName}": ${message}`);
    this.name = "NodeRegistrationError";
    this.nodeName = nodeName;
    this.issues = issues;
  }
}

export class NodeDefinitionRegistry {
  private nodes = new Map<string, NodeDefinition>();

  public register(definition: NodeDefinition): void {
    const parsed = NodeDefinitionSchema.safeParse(definition);
    if (!parsed.success) {
      const name = definition?.description?.name || "unknown";
      throw new NodeRegistrationError(
        name,
        parsed.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; "),
        parsed.error.issues
      );
    }

    this.nodes.set(definition.description.name, definition);
  }

  public get(name: string): NodeDefinition | undefined {
    return this.nodes.get(name);
  }

  public list(): NodeDefinition[] {
    return Array.from(this.nodes.values());
  }

  public getLatestVersion(name: string): number | undefined {
    const def = this.nodes.get(name);
    return def ? getLatestVersion(def.description) : undefined;
  }

  public getSupportedVersions(name: string): number[] {
    const def = this.nodes.get(name);
    return def ? getSupportedVersions(def.description) : [];
  }

  public has(name: string): boolean {
    return this.nodes.has(name);
  }

  public clear(): void {
    this.nodes.clear();
  }
}

export const v2NodeRegistry = new NodeDefinitionRegistry();
