import { describe, expect, it } from "vitest";
import {
  evaluateDisplayOptions,
  getLatestVersion,
  resolvePinnedVersion,
} from "../versioning";
import type { INodeTypeDescription } from "../types";

const sampleDesc: INodeTypeDescription = {
  displayName: "Sample",
  name: "ovra.sample",
  icon: "Box",
  group: ["flow"],
  version: [1, 2],
  defaultVersion: 2,
  subtitle: "sample",
  description: "Sample node",
  inputs: ["main"],
  outputs: ["main"],
  properties: [],
};

describe("Node Versioning & DisplayOptions", () => {
  it("resolves latest and pinned workflow versions", () => {
    expect(getLatestVersion(sampleDesc)).toBe(2);
    expect(resolvePinnedVersion(sampleDesc, 1)).toBe(1);
    expect(resolvePinnedVersion(sampleDesc, undefined)).toBe(2);
  });

  it("evaluates @version, @feature, show, and hide displayOptions", () => {
    expect(
      evaluateDisplayOptions(
        { show: { mode: ["advanced"] }, "@version": [2], "@feature": ["beta"] },
        { mode: "advanced" },
        2,
        ["beta"]
      )
    ).toBe(true);
    expect(
      evaluateDisplayOptions(
        { hide: { mode: ["disabled"] } },
        { mode: "disabled" },
        2,
        []
      )
    ).toBe(false);
  });
});
