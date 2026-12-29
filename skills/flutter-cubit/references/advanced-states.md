# Advanced Cubit State Patterns (Dart 3+)

Load this file when a feature needs pull-to-refresh, mutations over already-loaded data, pagination, multi-repository orchestration, or legacy `domain/use_case/` migration. Keep all state files pure Dart (**zero `package:flutter/...` imports**, no Freezed, no `build_runner`).

---

## Pattern 1 — Retaining Loaded Data During Refresh / Mutation

Avoid replacing rendered content with a full-screen `Loading` state when refreshing or mutating an item. Keep the data inside `{Name}Loaded` and expose transient flags.

```dart
final class {Name}Loaded extends {Name}State {
  final {Entity} data;
  final bool isRefreshing;
  final String? actionError;

  const {Name}Loaded(
    this.data, {
    this.isRefreshing = false,
    this.actionError,
  });

  {Name}Loaded copyWith({
    {Entity}? data,
    bool? isRefreshing,
    String? Function()? actionError,
  }) {
    return {Name}Loaded(
      data ?? this.data,
      isRefreshing: isRefreshing ?? this.isRefreshing,
      actionError: actionError != null ? actionError() : this.actionError,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is {Name}Loaded &&
          other.data == data &&
          other.isRefreshing == isRefreshing &&
          other.actionError == actionError;

  @override
  int get hashCode => Object.hash(data, isRefreshing, actionError);
}
```

- On refresh/mutation failure, emit `current.copyWith(isRefreshing: false, actionError: () => message)` so existing content stays visible.
- In the UI, use `BlocConsumer` with `listenWhen` watching `actionError != null` to show a snackbar, and `BlocSelector` on leaf widgets to avoid unnecessary rebuilds.

---

## Pattern 2 — Pagination / Infinite Scroll

Track list items, cursor/page, and loading flags explicitly. Guard `loadMore()` against duplicate concurrent requests.

```dart
final class {Name}ListLoaded extends {Name}State {
  final List<{Entity}> items;
  final bool hasMore;
  final bool isLoadingMore;
  final String? loadMoreError;

  const {Name}ListLoaded({
    required this.items,
    required this.hasMore,
    this.isLoadingMore = false,
    this.loadMoreError,
  });
}

Future<void> loadMore() async {
  final current = state;
  if (current is! {Name}ListLoaded || current.isLoadingMore || !current.hasMore) {
    return;
  }

  emit({Name}ListLoaded(
    items: current.items,
    hasMore: current.hasMore,
    isLoadingMore: true,
  ));

  final result = await _repo.getPage(page: _nextPage);
  if (isClosed) return;

  switch (result) {
    case ApiSuccess(:final data):
      _nextPage++;
      emit({Name}ListLoaded(
        items: [...current.items, ...data.items],
        hasMore: data.hasMore,
      ));
    case ApiFailure(:final failure):
      emit({Name}ListLoaded(
        items: current.items,
        hasMore: current.hasMore,
        loadMoreError: _mapFailureToMessage(failure),
      ));
  }
}
```

---

## Pattern 3 — Multi-Repository Orchestration & Parallel Calls

Inject 2+ `domain/repo/` contracts directly into the Cubit constructor. Run independent fetches in parallel with Dart 3 record `.wait`, guard with `if (isClosed) return;`, and fail fast on the first `ApiFailure`.

```dart
class {Name}Cubit extends Cubit<{Name}State> {
  final RepoA _repoA;
  final RepoB _repoB;

  {Name}Cubit(this._repoA, this._repoB) : super(const {Name}Initial());

  Future<void> loadAll() async {
    emit(const {Name}Loading());

    final (resultA, resultB) = await (
      _repoA.fetchA(),
      _repoB.fetchB(),
    ).wait;
    if (isClosed) return;

    switch ((resultA, resultB)) {
      case (ApiSuccess(data: final a), ApiSuccess(data: final b)):
        emit({Name}Loaded(a, b));
      case (ApiFailure(:final failure), _) || (_, ApiFailure(:final failure)):
        emit({Name}Error(_mapFailureToMessage(failure)));
    }
  }
}
```

---

## Pattern 4 — Migrating Legacy `domain/use_case/` Into a Cubit

When touching a feature that still has files under `domain/use_case/`:

1. Search all callers of the use case across `lib/` and `test/`.
2. **If used by 1 Cubit**: inline its validation/orchestration logic into the calling Cubit method and inject the `domain/repo/` contract directly into the Cubit constructor.
3. **If used by 2+ Cubits**: move the pure shared function/helper into `core/` (not a per-feature use case).
4. Remove the use case registration from `core/di/`.
5. Update unit tests to test the Cubit (or `core/` helper) directly.
6. Delete the obsolete `domain/use_case/` file and mention the migration in the review summary.
