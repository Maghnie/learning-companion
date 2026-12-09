// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

// For `npm run test:mutation`. pipelineClient.test.ts runs the real module
// worker, which Stryker's mutant switching does not reach, so it would fail
// the initial run; the scrubber it exercises is covered in-process.
export default mergeConfig(
	viteConfig,
	defineConfig({
		test: { exclude: ["src/data/pipelineClient.test.ts"] },
	}),
);
