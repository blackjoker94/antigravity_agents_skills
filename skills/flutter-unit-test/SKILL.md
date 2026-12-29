---
name: flutter-unit-test
description: >-
  Writes deterministic, zero-codegen Dart and Flutter unit tests for data
  repositories, Cubits, core helpers, and bug fixes using mocktail or pure-Dart
  fakes (never mockito or build_runner). Use whenever creating, updating, or
  fixing *_test.dart files or mocking dependencies. Don't use for full-app
  device integration tests (use flutter-add-integration-test).
---

# Dart & Flutter Unit Testing (Zero Codegen)

Write deterministic unit tests mirroring `lib/` under `test/`. **No `mockito` `@GenerateMocks`. No `build_runner`.**

## Core Rules

- **One behavior per `test()`**: Separate happy path, empty state, validation short-circuit, and failure mapping into distinct `test(...)` cases.
- **Zero codegen mocking**:
  - Inspect `pubspec.yaml` first. Use `package:mocktail/mocktail.dart` (`class MockX extends Mock implements X {}`) if installed, or write a lightweight pure-Dart fake (`class FakeXRepo implements XRepo {}`). Ask/justify before adding `dev:mocktail` or `dev:bloc_test`.
  - Ignore any generic plugin instructions suggesting `mockito` or `dart run build_runner build`.
- **Deterministic async**: Never use wall-clock `Future.delayed(...)` sleeps in tests. Use `Completer<T>` or `fakeAsync` to control timing and cancellation.
- **Bug fixes**: Write a reproducing test that fails before the fix and passes after.

## Pattern 1 — Data Repository Test (`test/features/{feature}/data/repo/{name}_repo_impl_test.dart`)

Verify DTO-to-entity mapping on success and verify exceptions are caught at the data boundary and mapped to typed `Failure` inside `ApiResult<T>`.

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

class MockRemoteDataSource extends Mock implements {Name}RemoteDataSource {}

void main() {
  late MockRemoteDataSource dataSource;
  late {Name}RepoImpl repo;

  setUp(() {
    dataSource = MockRemoteDataSource();
    repo = {Name}RepoImpl(dataSource);
  });

  group('{Name}RepoImpl.get{Name}', () {
    test('returns ApiSuccess with domain entity when data source succeeds', () async {
      when(() => dataSource.fetch{Name}('1'))
          .thenAnswer((_) async => const {Name}Model(id: '1', title: 'Item'));

      final result = await repo.get{Name}('1');

      expect(result, isA<ApiSuccess<{Name}Entity>>());
      verify(() => dataSource.fetch{Name}('1')).called(1);
    });

    test('catches ServerException and returns ApiFailure(ServerFailure)', () async {
      when(() => dataSource.fetch{Name}('1')).thenThrow(const ServerException());

      final result = await repo.get{Name}('1');

      expect(result, isA<ApiFailure<{Name}Entity>>());
    });
  });
}
```

## Pattern 2 — Cubit Test (`test/features/{feature}/presentation/cubit/{name}_cubit_test.dart`)

Use `blocTest` if `bloc_test` is in `pubspec.yaml`; otherwise assert `cubit.stream` with `emitsInOrder` in `flutter_test`. Always test the mid-flight `close()` guard on async methods.

```dart
import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

class Mock{Name}Repo extends Mock implements {Name}Repo {}

void main() {
  late Mock{Name}Repo repo;
  late {Name}Cubit cubit;

  setUp(() {
    repo = Mock{Name}Repo();
    cubit = {Name}Cubit(repo);
  });

  tearDown(() => cubit.close());

  group('{Name}Cubit.load', () {
    test('emits [Loading, Loaded] when repository succeeds', () async {
      const entity = {Name}Entity(id: '1', title: 'Item');
      when(() => repo.get{Name}('1'))
          .thenAnswer((_) async => const ApiSuccess(entity));

      final expectation = expectLater(
        cubit.stream,
        emitsInOrder([const {Name}Loading(), const {Name}Loaded(entity)]),
      );

      await cubit.load('1');
      await expectation;
    });

    test('emits [Loading, Error] when repository fails', () async {
      when(() => repo.get{Name}('1'))
          .thenAnswer((_) async => const ApiFailure(NetworkFailure()));

      final expectation = expectLater(
        cubit.stream,
        emitsInOrder([
          const {Name}Loading(),
          const {Name}Error('No internet connection.'),
        ]),
      );

      await cubit.load('1');
      await expectation;
    });

    test('does not emit after cubit is closed while request is in flight', () async {
      final completer = Completer<ApiResult<{Name}Entity>>();
      when(() => repo.get{Name}('1')).thenAnswer((_) => completer.future);

      final future = cubit.load('1');
      await cubit.close();
      completer.complete(const ApiSuccess({Name}Entity(id: '1', title: 'Item')));

      await expectLater(future, completes);
    });
  });
}
```

## Gotchas

- **`mocktail` closure syntax**: Pass a zero-arg closure to `when` and `verify`: `when(() => repo.get(any()))` — NOT `when(repo.get(any))` (which throws a null/type error).
- **Custom argument matchers**: Whenever `any()` or `captureAny()` is used for a non-primitive parameter type `MyParams`, call `registerFallbackValue(const MyParams.empty())` inside `setUpAll(() { ... })`.
- **Async stubs**: Always use `.thenAnswer((_) async => value)` for `Future` returns; `.thenReturn` throws on async methods.
- **State value equality**: `emitsInOrder` and `blocTest` fail if `{Name}Loaded` / `{Name}Error` lack `Equatable` or `operator ==` / `hashCode`.

## Validation Loop

1. Run `flutter test <path/to/target_test.dart>`.
2. Run `analyze_files` (Dart MCP) or `flutter analyze <path/to/target_test.dart>`.
3. Fix any failures or lints and re-run until green.
