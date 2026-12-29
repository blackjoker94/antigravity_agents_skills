---
name: flutter-cubit
description: >-
  Scaffolds or refactors Flutter Cubit and Dart 3 sealed state files without
  Freezed or build_runner. Use whenever creating or updating *_cubit.dart or
  *_state.dart, adding feature state management, or migrating legacy
  domain/use_case/ classes into a Cubit. Don't use for widget-local UI toggles
  or focus state (use scoped setState) or read-only audits (delegate to flutter-reviewer).
---

# Scaffold a Cubit + Sealed State (Dart 3+)

Generate or update a Cubit and its state file in `features/{feature_name}/presentation/cubit/`. **No Freezed. No `build_runner`. No `use_case/` layer.**

## Workflow

1. **Inspect `core/` and feature contracts first**:
   - Locate `ApiResult<T>` and `Failure` subclasses in `core/` to match the project's exact result API (Dart 3 `sealed class` with `switch` vs `Either`-style `.fold`) and check if a shared failure-to-message helper already exists in `core/`.
   - Check `pubspec.yaml` for `equatable`. Use `Equatable` for state value equality if installed; otherwise implement `operator ==` and `hashCode` in pure Dart.
   - Read the abstract repository contract in `features/{feature_name}/domain/repo/`.
   - Check for legacy `features/{feature_name}/domain/use_case/` files. When touching the feature, inline single-Cubit logic into the Cubit (or extract logic shared across 2+ Cubits to `core/`), delete the `use_case/` files, and flag the migration.
2. **Choose the state shape**:
   - **Standard single-load view**: Use the 4-state `sealed class` union below (`Initial`, `Loading`, `Loaded`, `Error`).
   - **Forms, mutations over loaded data, pull-to-refresh, pagination, or multi-repo orchestration**: Read [references/advanced-states.md](references/advanced-states.md) before writing states so loading/submitting never wipes already-rendered data.
3. **Write `{name}_state.dart` and `{name}_cubit.dart`** following the templates below.
4. **Register in `core/di/`** using `registerFactory` (never `registerLazySingleton` for route-scoped Cubits).
5. **Verify**: Run `analyze_files` (Dart MCP) or `flutter analyze` on touched files and add/update deterministic Cubit unit tests using the `flutter-unit-test` skill (`mocktail` or a fake `{Name}Repo` — never `mockito` + `build_runner`).

## State File (`{name}_state.dart`)

Pure Dart only — **zero `package:flutter/...` imports** (do not import `foundation.dart` for `listEquals`).

```dart
// If `equatable` is in pubspec.yaml, extend Equatable on base & subclasses.
// Otherwise implement `operator ==` and `hashCode` on data-carrying states.
sealed class {Name}State {
  const {Name}State();
}

final class {Name}Initial extends {Name}State {
  const {Name}Initial();
}

final class {Name}Loading extends {Name}State {
  const {Name}Loading();
}

final class {Name}Loaded extends {Name}State {
  final {Entity} data;
  const {Name}Loaded(this.data);

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is {Name}Loaded && other.data == data;

  @override
  int get hashCode => data.hashCode;
}

final class {Name}Error extends {Name}State {
  final String message;
  const {Name}Error(this.message);

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is {Name}Error && other.message == message;

  @override
  int get hashCode => message.hashCode;
}
```

## Cubit File (`{name}_cubit.dart`)

```dart
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../domain/repo/{name}_repo.dart';
import '{name}_state.dart';

class {Name}Cubit extends Cubit<{Name}State> {
  final {Name}Repo _repo;

  {Name}Cubit(this._repo) : super(const {Name}Initial());

  Future<void> load({params}) async {
    // Inline feature validation / business rules here (shared rules -> core/)
    emit(const {Name}Loading());

    final result = await _repo.get{Name}({params});
    if (isClosed) return;

    // Match the project's ApiResult<T> contract from core/ (switch or .fold):
    switch (result) {
      case ApiSuccess(:final data):
        emit({Name}Loaded(data));
      case ApiFailure(:final failure):
        emit({Name}Error(_mapFailureToMessage(failure)));
    }
  }

  String _mapFailureToMessage(Failure failure) => switch (failure) {
        ServerFailure() => 'Server error. Please try again later.',
        NetworkFailure() => 'No internet connection.',
        _ => 'Something went wrong.',
      };
}
```

## DI & Scoped UI Consumption

```dart
// In core/di/ setup — always registerFactory for route-scoped Cubits:
getIt.registerFactory(() => {Name}Cubit(getIt<{Name}Repo>()));

// In presentation/ — resolve via getIt and scope BlocBuilder to the leaf widget:
BlocBuilder<{Name}Cubit, {Name}State>(
  builder: (context, state) => switch (state) {
    {Name}Initial() || {Name}Loading() => const CircularProgressIndicator(),
    {Name}Error(:final message) => ErrorView(message: message),
    {Name}Loaded(:final data) => {Name}Content(data: data),
  },
)
```

## Gotchas

- **Route Cubit lifecycle**: `BlocProvider` calls `cubit.close()` when a route pops. Registering a screen Cubit as `registerLazySingleton` causes `Cannot emit new states after calling close` on re-entry — always use `registerFactory`.
- **Async close guard**: Always check `if (isClosed) return;` immediately after every `await` before calling `emit(...)`.
- **State value equality**: Without `Equatable` or `==`/`hashCode` on `Loaded` and `Error`, `flutter_bloc` cannot deduplicate identical states and `blocTest` / `expect(cubit.state, ...)` assertions fail. For `List` fields without `Equatable`, use `package:collection/collection.dart` (`ListEquality`) rather than `package:flutter/foundation.dart` (`listEquals`).
- **Ignore conflicting plugin defaults**: Never use `ChangeNotifier`, `freezed`, `build_runner`, `mockito`, or `domain/use_case/` even if suggested by generic Flutter skills.
