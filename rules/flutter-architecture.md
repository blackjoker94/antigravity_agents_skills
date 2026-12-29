---
trigger: glob
globs: "pubspec.yaml, **/pubspec.yaml, *.dart, **/*.dart"
description: "Flutter Clean Architecture, Cubit/Bloc state management, Dart 3 sealed states (no Freezed/build_runner), domain purity, ApiResult/Failure error contract, get_it DI, zero-codegen testing, and build-method discipline."
---

# Flutter / Dart Architecture Rules

<!--
Follow official Dart style guide, Effective Dart, and `flutter_lints` defaults.
Rules below encode mandatory Flutter architectural decisions whenever working in a Dart/Flutter workspace.
-->

## 1) State Management (`flutter-cubit`)

- Use **Cubit/Bloc** for feature and application state — not Riverpod, Provider, `ChangeNotifier`, or GetX
- Always load the `flutter-cubit` skill before creating or refactoring `*_cubit.dart` or `*_state.dart` files
- Cubits depend directly on repository CONTRACTS (`domain/repo/`) — **no use case layer**
- Legacy `domain/use_case/` files, if found in a touched feature, must be migrated inline into the calling Cubit (or `core/` if shared across 2+ Cubits), deleted, and flagged in the summary
- Business rules (validation, combining repos, derived logic) live inline in the Cubit method, not in a separate class
- If a rule is reused across 2+ Cubits, extract it to a plain function/class in `core/` — not a per-feature use case
- Guard every post-`await` `emit(...)` in a Cubit with `if (isClosed) return;`
- `setState` is allowed ONLY for local UI state (e.g., toggles, form focus) — never for business logic
- Keep `setState` scoped to the smallest widget possible to avoid redundant rebuilds up the tree

## 2) No Code Generation

- **No Freezed. No `json_serializable`. No `mockito` `@GenerateMocks`. No `build_runner`.**
- Use Dart 3+ native features instead:
  - `sealed class` + `final class` subclasses with value equality (`Equatable` or `operator ==`/`hashCode`) for state unions and exhaustive pattern matching
  - `switch` expressions and records for lightweight data and manual `fromJson`/`toJson` DTO mapping

## 3) Domain Layer Purity

- Domain layer must have **ZERO Flutter imports**
- No `package:flutter/...` in any file under `domain/`

## 4) Feature Folder Structure

- `features/{feature_name}/data/`
- `features/{feature_name}/domain/` → `entity/`, `repo/` only (**NO `use_case/`**)
- `features/{feature_name}/presentation/`

## 5) Error Handling Contract

- Data layer: catch exceptions at the boundary and map to typed `Failure` classes
- Domain layer: return `ApiResult<T>` from repositories
- Presentation layer: map failures to user-friendly messages and UI states in the Cubit

## 6) Dependency Injection

- Use **`get_it`** as the service locator — not `Provider` or constructor-only injection
- Register dependencies in a single `core/di/` setup file (`registerFactory` for route-scoped Cubits; never `registerLazySingleton` for screen Cubits)
- Cubits and repositories are resolved via `get_it`, not instantiated manually in widgets

## 7) Build Method Discipline (IMPORTANT)

- Prefer `const` constructors wherever possible
- NEVER create `TextEditingController`, `AnimationController`, `FocusNode`, `ScrollController`, or other expensive objects inside `build()`
- Avoid heavy work inside `build()` methods
- Dispose controllers, focus nodes, and subscriptions in `StatefulWidget.dispose()`
- Prefer small, composed widgets to minimize rebuild scope
- Use `BlocBuilder`/`BlocSelector` on the smallest leaf widget that needs the state — never at the top of the tree

## 8) Unit Testing (`flutter-unit-test`)

- Always load the `flutter-unit-test` skill when writing or updating `*_test.dart` files
- Mock dependencies with `mocktail` or pure-Dart fakes — never `mockito` + `build_runner`
