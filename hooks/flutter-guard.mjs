// Flutter Clean Architecture & No-Codegen guardrails for Antigravity hooks.
// Outputs strictly valid protojson and always exits 0.

import fs from 'node:fs';
import path from 'node:path';

const normalizePath = (p) => String(p || '').replace(/\\/g, '/');

const isDartFile = (normPath) => /\.dart$/i.test(normPath);

const isDomainDartFile = (normPath) =>
  isDartFile(normPath) && /(?:^|\/)domain\//i.test(normPath);

const isUseCaseDartFile = (normPath) =>
  isDartFile(normPath) && /(?:^|\/)domain\/use_cases?\//i.test(normPath);

const isGeneratedDartFile = (normPath) =>
  /\.(?:freezed|g|mocks)\.dart$/i.test(normPath);

const isPubspecYaml = (normPath) =>
  /(?:^|\/)pubspec\.yaml$/i.test(normPath);

function extractEditPairs(args) {
  if (!args || typeof args !== 'object') return [];
  if (typeof args.Content === 'string') {
    return [{ oldText: '', newText: args.Content }];
  }
  const pairs = [];
  if (typeof args.Replacement === 'string') {
    pairs.push({
      oldText: typeof args.Target === 'string' ? args.Target : '',
      newText: args.Replacement,
    });
  }
  if (Array.isArray(args.Edits)) {
    for (const edit of args.Edits) {
      if (edit && typeof edit.Replacement === 'string') {
        pairs.push({
          oldText: typeof edit.Target === 'string' ? edit.Target : '',
          newText: edit.Replacement,
        });
      }
    }
  }
  return pairs;
}

function introducedMatch(pairs, regex) {
  for (const { oldText, newText } of pairs) {
    if (regex.test(newText) && !regex.test(oldText)) {
      return true;
    }
  }
  return false;
}

const DART_CODEGEN_PATTERNS = [
  { label: 'package:freezed_annotation/', regex: /package:freezed_annotation\// },
  { label: 'package:json_annotation/', regex: /package:json_annotation\// },
  { label: 'package:mockito/annotations.dart', regex: /package:mockito\/annotations\.dart/ },
  { label: '@freezed / @Freezed / @unfreezed', regex: /@(?:[fF]reezed|unfreezed)\b/ },
  { label: '@JsonSerializable', regex: /@JsonSerializable\b/ },
  { label: '@GenerateMocks / @GenerateNiceMocks', regex: /@Generate(?:Nice)?Mocks\b/ },
  { label: "part '*.freezed.dart' / '*.g.dart'", regex: /\bpart\s+['"][^'"]*\.(?:freezed|g)\.dart['"]/ },
];

const PUBSPEC_CODEGEN_PATTERNS = [
  { label: 'freezed', regex: /^\s*freezed\s*:/m },
  { label: 'freezed_annotation', regex: /^\s*freezed_annotation\s*:/m },
  { label: 'build_runner', regex: /^\s*build_runner\s*:/m },
  { label: 'json_serializable', regex: /^\s*json_serializable\s*:/m },
];

function checkPreToolUse(event) {
  const toolName = event?.toolCall?.name || '';
  const args = event?.toolCall?.args || {};

  if (toolName === 'write_file' || toolName === 'edit_file') {
    const filePath = normalizePath(args.Path);
    if (!filePath) return {};

    if (isGeneratedDartFile(filePath)) {
      return {
        decision: 'deny',
        reason:
          'Blocked by flutter-guard: generated *.freezed.dart / *.g.dart / *.mocks.dart files are forbidden. Use Dart 3 sealed classes, manual fromJson/toJson switch expressions, and mocktail or pure-Dart fakes.',
      };
    }

    if (isUseCaseDartFile(filePath)) {
      return {
        decision: 'deny',
        reason:
          'Blocked by flutter-guard: domain/use_case/ files are forbidden. Inline single-Cubit logic into the calling Cubit (or move shared logic across 2+ Cubits into core/).',
      };
    }

    const pairs = extractEditPairs(args);

    if (isDomainDartFile(filePath)) {
      const flutterImportRe = /^\s*(?:import|export)\s+['"]package:flutter\//m;
      if (introducedMatch(pairs, flutterImportRe)) {
        return {
          decision: 'deny',
          reason:
            'Blocked by flutter-guard: domain/ layer must remain pure Dart with ZERO package:flutter/ imports or exports.',
        };
      }
    }

    if (isDartFile(filePath)) {
      for (const { label, regex } of DART_CODEGEN_PATTERNS) {
        if (introducedMatch(pairs, regex)) {
          return {
            decision: 'deny',
            reason: `Blocked by flutter-guard: codegen/mockito pattern (${label}) is forbidden. Use Dart 3 native sealed classes, manual switch JSON parsing, and mocktail or pure-Dart fakes.`,
          };
        }
      }
    }

    if (isPubspecYaml(filePath)) {
      for (const { label, regex } of PUBSPEC_CODEGEN_PATTERNS) {
        if (introducedMatch(pairs, regex)) {
          return {
            decision: 'deny',
            reason: `Blocked by flutter-guard: adding codegen dependency (${label}) to pubspec.yaml is forbidden by project architecture rules.`,
          };
        }
      }
    }

    return {};
  }

  if (toolName === 'run_command') {
    const cmd = String(args.CommandLine || '');

    if (/\b(?:dart|flutter)\s+(?:packages\s+)?(?:pub\s+)?run\s+build_runner\b/i.test(cmd)) {
      return {
        decision: 'deny',
        reason:
          'Blocked by flutter-guard: build_runner is forbidden. Use Dart 3 native sealed classes, manual JSON parsing, and mocktail or pure-Dart fakes.',
      };
    }

    const pubAddMatch = cmd.match(/\b(?:dart|flutter)\s+pub\s+add\b[^\r\n;|&]*/i);
    if (pubAddMatch) {
      const addSegment = pubAddMatch[0];
      const forbidden = addSegment.match(
        /(?:^|\s)(?:dev:)?(freezed|freezed_annotation|build_runner|json_serializable|mockito)(?::|\s|$)/i
      );
      if (forbidden) {
        return {
          decision: 'deny',
          reason: `Blocked by flutter-guard: installing '${forbidden[1]}' via pub add is forbidden. Use Dart 3 native features and mocktail or pure-Dart fakes instead.`,
        };
      }
    }

    return {};
  }

  return {};
}

function checkPostToolUse(event) {
  if (event?.error) return {};
  const toolName = event?.toolCall?.name || '';
  if (toolName !== 'write_file' && toolName !== 'edit_file') return {};

  const rawPath = event?.toolCall?.args?.Path;
  if (!rawPath || typeof rawPath !== 'string') return {};
  const diskPath = path.isAbsolute(rawPath)
    ? rawPath
    : event?.cwd
      ? path.resolve(event.cwd, rawPath)
      : rawPath;
  const normPath = normalizePath(diskPath);
  if (!isDartFile(normPath)) return {};

  const notices = [];

  if (isDomainDartFile(normPath) && fs.existsSync(diskPath)) {
    const content = fs.readFileSync(diskPath, 'utf8');
    if (/^\s*(?:import|export)\s+['"]package:flutter\//m.test(content)) {
      notices.push(
        `[flutter-guard] WARNING: ${normPath} still contains a package:flutter/ import/export. Remove it to keep domain/ pure Dart.`
      );
    }
  }

  const featureMatch = normPath.match(/^(.*\/features\/[^/]+)\//i);
  if (featureMatch) {
    const featureRoot = featureMatch[1];
    for (const rel of ['domain/use_case', 'domain/use_cases']) {
      const ucDir = path.join(featureRoot, rel);
      if (fs.existsSync(ucDir)) {
        try {
          const dartFiles = fs
            .readdirSync(ucDir)
            .filter((f) => /\.dart$/i.test(f));
          if (dartFiles.length > 0) {
            notices.push(
              `[flutter-guard] NOTE: Legacy ${rel}/ found in this touched feature (${dartFiles.join(', ')}). Migrate single-Cubit logic inline into the Cubit (or shared logic to core/), delete these files, and flag the migration.`
            );
          }
        } catch {
          // Ignore unreadable directories.
        }
      }
    }
  }

  if (notices.length === 0) return {};
  const prefix =
    typeof event?.result === 'string' && event.result.length > 0
      ? `${event.result}\n\n`
      : '';
  return { overwriteResult: `${prefix}${notices.join('\n')}` };
}

let rawInput = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  rawInput += chunk;
});
process.stdin.on('end', () => {
  let output = {};
  try {
    const event = JSON.parse(rawInput || '{}');
    if (event.hookEventName === 'PreToolUse') {
      output = checkPreToolUse(event);
    } else if (event.hookEventName === 'PostToolUse') {
      output = checkPostToolUse(event);
    }
  } catch {
    output = {};
  }
  process.stdout.write(JSON.stringify(output));
  process.exit(0);
});
