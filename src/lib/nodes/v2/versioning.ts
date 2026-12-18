import type {
  IDisplayOptions,
  INodeProperty,
  INodeTypeDescription,
  NodeDefinition,
} from "./types";

export function getSupportedVersions(description: INodeTypeDescription): number[] {
  return Array.isArray(description.version)
    ? [...description.version].sort((a, b) => a - b)
    : [description.version];
}

export function getLatestVersion(description: INodeTypeDescription): number {
  if (description.defaultVersion) return description.defaultVersion;
  const versions = getSupportedVersions(description);
  return versions[versions.length - 1];
}

/**
 * Saved workflows pin their recorded nodeVersion; new nodes default to latest.
 */
export function resolvePinnedVersion(
  description: INodeTypeDescription,
  savedVersion?: number
): number {
  const supported = getSupportedVersions(description);
  if (savedVersion !== undefined && supported.includes(savedVersion)) {
    return savedVersion;
  }
  return getLatestVersion(description);
}

export function evaluateDisplayOptions(
  displayOptions: IDisplayOptions | undefined,
  params: Record<string, unknown>,
  nodeVersion: number,
  enabledFeatures: string[] = []
): boolean {
  if (!displayOptions) return true;

  if (displayOptions["@version"] && !displayOptions["@version"].includes(nodeVersion)) {
    return false;
  }

  if (displayOptions["@feature"]) {
    const hasAll = displayOptions["@feature"].every((f) => enabledFeatures.includes(f));
    if (!hasAll) return false;
  }

  if (displayOptions.show) {
    for (const [key, allowedValues] of Object.entries(displayOptions.show)) {
      const val = params[key];
      if (!allowedValues.includes(val as string | number | boolean)) {
        return false;
      }
    }
  }

  if (displayOptions.hide) {
    for (const [key, hiddenValues] of Object.entries(displayOptions.hide)) {
      const val = params[key];
      if (hiddenValues.includes(val as string | number | boolean)) {
        return false;
      }
    }
  }

  return true;
}

export function getVisibleProperties(
  description: INodeTypeDescription,
  params: Record<string, unknown>,
  nodeVersion: number
): INodeProperty[] {
  const features = description.features || [];
  return description.properties.filter((prop) =>
    evaluateDisplayOptions(prop.displayOptions, params, nodeVersion, features)
  );
}

export function migrateNodeParameters(
  def: NodeDefinition,
  fromVersion: number,
  toVersion: number,
  params: Record<string, unknown>
): Record<string, unknown> {
  if (fromVersion === toVersion) return { ...params };
  if (def.migrateParams) {
    return def.migrateParams(fromVersion, toVersion, { ...params });
  }
  return { ...params };
}
