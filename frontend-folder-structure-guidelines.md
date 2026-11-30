# Frontend Folder Structure

Where every file in `src/` goes, and how to name it.

The goal: anyone (person or AI agent) can decide where a file belongs in a few seconds, and find any file without searching.

**Read section 1. It answers most questions.** The rest is reference.

---

## 1. The rule

Ask one question: **does it render UI?**

> **Yes (a React component):** put it **next to what uses it.**
> Used by one page → that page's folder. Used by several pages of one feature → their nearest shared folder. Used across features → `components/`.
>
> **No (hook, helper, validation, constant, type, state, server call):** put it in the **global folder for its kind**, in the **file for its area.**
> `hooks/useVault.ts` holds every vault hook. `utils/vault.ts` holds every vault helper. `pages/` contains only components.

**Exception:** something used only inside one file stays in that file, **unexported**. Move it out only when a second file needs it.

### Decision tree

```text
Used only inside the file you're writing?
└── Yes → keep it in that file, unexported. Done.

Does it render UI?
│
├── Yes → place by who uses it
│   ├── Used across features                     → components/
│   │     └── one of 3+ alternatives for one job  → components/<family>/   (form/, loading/)
│   ├── Used by several pages of one feature     → their nearest shared folder
│   ├── Used by one page                         → pages/<area>/<page>/
│   └── A complex section of a page              → pages/<area>/<page>/<Section>/
│
└── No → place by kind, then by area file
    ├── React hook                     → hooks/use<Area>.ts
    ├── Pure helper                    → utils/<area>.ts   (or utils/<what-it-does>.ts)
    ├── Form validation schema         → validation/<area>.ts
    ├── Constant, message, limit       → constants/<area>.ts
    ├── URL path or path builder       → constants/routes.ts
    ├── App type or type guard         → types/<area>.ts
    ├── Jotai atom or React context    → store/<state>.ts
    ├── Server request                 → api/<area>.ts
    ├── Mock dataset                   → data/
    └── Image, font, CSS               → assets/
```

### Area files

An **area** is a feature or domain of the app: `vault`, `role`, `user`, `workflow`, `auth`. Inside a global folder, one file holds everything of that kind for one area:

```text
hooks/useVault.ts       constants/vault.ts      validation/vault.ts
utils/vault.ts          types/vault.ts          api/vaultSecrets.ts, api/vaultNotes.ts, ...
```

- Code not tied to any area is named by **what it does**: `utils/format.ts`, `utils/download.ts`, `hooks/useAsyncAction.ts`.
- **No vague names.** `common.ts`, `shared.ts`, `helpers.ts`, `utils.ts`, `misc.ts` and `messages.ts` say nothing about what's inside, so they collect unrelated code. If you can't name a file after its area or its one job, it holds more than one thing: split it.
- When an area file grows too large to work with, **split it with the same prefix**: `useVaultSecrets.ts`, `useVaultNotes.ts`. Never add sub-folders inside global folders.
- Before creating a file, check whether the area's file already exists. If it does, add to it.

### When it's unclear

- **Code touches two areas** (e.g. a helper that takes a user and a role): put it in the area of its **main input or result**. Don't create a combined file.
- **Unsure whether something counts as "used across features"**: keep it in the feature. Moving it to `components/` later is easy; finding out a global component is used once is not.
- **Still unsure**: pick the closest existing file, and raise it in review. Never create a new folder to avoid deciding.

---

## 2. Folder reference

| Folder        | What goes in                                      | File names                         | Example                         |
| ------------- | ------------------------------------------------- | ---------------------------------- | ------------------------------- |
| `api/`        | Server requests, server-format types, converters  | `<area>.ts`                        | `api/roles.ts`                  |
| `assets/`     | Images, fonts, global CSS                         | by purpose                         | `assets/styles/n-auth.css`      |
| `components/` | UI used across features                           | `PascalCase.tsx`                   | `components/Badge.tsx`          |
| `constants/`  | Fixed values: limits, UI messages, config, routes | `<area>.ts`                        | `constants/vault.ts`            |
| `data/`       | Mock datasets for endpoints that don't exist yet  | `mock<Area>.ts`                    | `data/mockVault.ts`             |
| `hooks/`      | **Every** React hook                              | `use<Area>.ts`                     | `hooks/useRoles.ts`             |
| `pages/`      | Route pages and their components, **UI only**     | `PascalCase.tsx`                   | `pages/vault/EnvView/index.tsx` |
| `routes/`     | Router setup, guards, lazy page loading           | camelCase                          | `routes/lazyPages.ts`           |
| `store/`      | Jotai atoms and React contexts                    | `<state>.ts`                       | `store/session.ts`              |
| `types/`      | The app's own types and type guards               | `<area>.ts`                        | `types/role.ts`                 |
| `utils/`      | Pure helpers, error classes                       | `<area>.ts` or `<what-it-does>.ts` | `utils/format.ts`               |
| `validation/` | Form validation schemas (yup)                     | `<area>.ts`                        | `validation/role.ts`            |

Rules that apply to specific folders:

- **`constants/`** holds values only, no logic. Small path builders (`roleEditPath(id)`) in `constants/routes.ts` are the one exception.
- **`types/`** holds the app's own types. Server-format types (`RawRole`) stay in `api/`. Runtime code (`ApiError`, `errorStatus`) goes to `utils/`.
- **`store/`:** shared state is never exported from `pages/`, even when only one page uses it.
- **`hooks/`:** hooks are never exported from `pages/` or `components/`. A hook used only inside one component file stays there, unexported, like any private helper (the exception in section 1). As soon as a second file needs it, it moves to `hooks/use<Area>.ts`.
- **`validation/`** is for checking **user input** (forms, fields). Other checks, like whether a workflow graph is valid, are helpers and go to `utils/<area>.ts`.
- **`types/`** also holds ambient declarations for third-party globals (`turnstile.d.ts`).

### Import direction

Each layer imports only from the layers below it. This prevents circular imports.

```text
routes/  →  pages/  →  components/  →  hooks/  →  api/  →  store/, data/  →  utils/, validation/, constants/, types/
```

- Nothing imports from `pages/` except `routes/`.
- `components/` never imports from `pages/`. `hooks/` never imports from `components/` or `pages/`.
- `utils/`, `validation/`, `constants/` and `types/` import only from each other.
- **Type-only imports** (`import type { ButtonState } from '@/components/LoadingButton'`) may point upward, since they disappear at runtime.

---

## 3. `pages/`

### Route folders

Each route gets a camelCase folder with an `index.tsx` that exports the page as a named export (`VaultPage`). Related routes are grouped by area:

```text
pages/
├── vault/                   one route, index.tsx is the page
├── account/
│   ├── AccountCard.tsx      used by all four account pages → their shared parent
│   ├── profile/
│   ├── security/
│   ├── organization/
│   └── devices/
└── admin/
    └── roles/               a list / details / form feature
        ├── RoleDetails.tsx  used by all three routes → their shared parent
        ├── list/index.tsx
        ├── details/index.tsx
        └── form/
            ├── index.tsx
            └── RoleForm.tsx
```

### What `index.tsx` does

The page's `index.tsx` **composes**: it loads data through hooks, handles loading, error and not-found states, and arranges sections. Detailed UI lives in the section components.

### Component folders and splitting

A component starts as one file. When it needs its own child components, it becomes a PascalCase folder with the same name:

```text
EnvView.tsx     →   EnvView/
                    ├── index.tsx          the component itself
                    └── SecretDialogs.tsx  only EnvView uses it
```

Imports don't change: `./EnvView` resolves to `EnvView/index.tsx`.

The same applies at any depth. If `SecretDialogs` grows children, it becomes `EnvView/SecretDialogs/`.

**Split a component when** it has independent sections, a section has its own state, or it's hard to follow. **Do not split** because of line count alone, and do not create a folder for a component with no children.

**Do not over-nest.** `EnvView/components/dialogs/secret/SecretDialog.tsx` is wrong. `EnvView/SecretDialogs.tsx` is right.

---

## 4. `components/`

Only UI used **across features**. A component used by one feature lives in that feature's `pages/` folder, even if it looks reusable. Move it to `components/` when a second feature needs it.

### Two kinds of folder

| Folder                             | Means                                                                     | Entry                                             |
| ---------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------- |
| `PascalCase/` (`AppShell/`)        | **One component** split into parts                                        | `index.tsx`                                       |
| `camelCase/` (`form/`, `loading/`) | **A family**: 3 or more components that are alternatives for the same job | none; import each file: `@/components/form/Input` |

Everything else stays flat at the root of `components/`. Family folders get no `index.ts` barrel file: imports stay explicit, and barrels tend to cause circular imports.

### Screen-specific variants belong to the screen

A variant that matches one screen's layout lives with that screen, even if it's built from global pieces: `OverviewSkeleton` goes in `pages/overview/`, not `components/loading/`.

### Which loader to use

| Situation                                             | Use                                                            |
| ----------------------------------------------------- | -------------------------------------------------------------- |
| Whole screen waiting (app start, auth check)          | `ScreenLoader`                                                 |
| Content area whose shape you know (table, list, text) | a `Skeleton` (`TableSkeleton`, `ListSkeleton`, `SkeletonText`) |
| Button doing work                                     | `LoadingButton`                                                |
| Small inline "working…" next to text                  | `NSpinner`                                                     |
| `NLoader`                                             | never directly; it's the building block for the others         |

Do not create a new loader without checking this table.

### Component files export only components

A `.tsx` component file exports components, plus that component's own props and variant types (`LoadingButtonProps`, `BadgeTone`). Nothing else: constants go to `constants/`, hooks go to `hooks/`. If several components share a class string, make it a small component when they style the same element. When they style different elements (a link and a button), put the string in `constants/styles.ts` (`MENU_ITEM_CLASS`, `REQUIRED_MARK`).

---

## 5. `api/`

`api/` talks to the server and converts between the server's data format and the app's:

```ts
/** The server's shape. Unexported, stays in api/. */
interface RawRole {
  role_id: number
  role_name: string
}

/** Converts to the app's shape (types/role.ts). Unexported, stays in api/. */
const toRole = (r: RawRole): Role => ({ roleId: r.role_id, name: r.role_name })

export const fetchRole = async (id: number): Promise<Role> => {
  const { data } = await apiClient.get<RawRole>(`/roles/${id}`)
  return toRole(data)
}
```

- **UI never imports from `api/`.** Only `hooks/` imports request functions. If a page needs a limit, a helper or a type that lives in `api/`, that thing is in the wrong place: move it to `constants/`, `utils/`, `validation/` or `types/`.
- **Server-format types and converters stay in `api/`,** unexported. Export one only when a test needs it.
- **Paging:** use `PAGE_SIZE` and `fetchAllPages` from `api/paging.ts`. Don't define a page size or a paging loop per file. (It's a separate file because tests replace `client.ts` with a fake.)
- **Errors:** `ApiError`, `errorStatus`, `errorCode` and the app's error classes live in `utils/apiError.ts`.
- **Mocks:** a file that uses `data/` instead of the server starts with `/** MOCK: no backend endpoint yet */`. It uses the same file name and function signatures the real endpoint will, so nothing else changes when the real one replaces it. `grep -r MOCK src/api` lists every mock.

---

## 6. Naming

| What                                      | Case                                      | Examples                                       |
| ----------------------------------------- | ----------------------------------------- | ---------------------------------------------- |
| Component file                            | PascalCase                                | `RoleForm.tsx`, `LoadingButton.tsx`            |
| Component folder (one component in parts) | PascalCase, matching the file it replaced | `AppShell/`, `EnvView/`                        |
| Route, group, family and global folders   | camelCase                                 | `vault/`, `accessPolicies/`, `form/`, `hooks/` |
| Non-component file                        | camelCase, by area or by what it does     | `vault.ts`, `format.ts`, `mockAdmin.ts`        |
| Hook file                                 | `use<Area>.ts`                            | `useVault.ts`, `useRoles.ts`                   |
| Page export                               | `<Name>Page`                              | `VaultPage`, `RoleDetailPage`                  |

- Area names are **singular** (`vault.ts`, `role.ts`, `user.ts`). Existing plural names in `hooks/` (`useRoles.ts`) and `api/` (`roles.ts`) stay as they are; don't rename them just for this.
- **Never rename a folder by changing only its letter case** (`appShell/` → `AppShell/`). Git on Windows and macOS doesn't detect it, so the build passes on one machine and fails on another.

---

## 7. Target structure

The full layout after the restructure. `…` marks files left out for length.

```text
src/
├── main.tsx  App.tsx  AppProviders.tsx  index.css
│
├── api/
│   ├── client.ts                 axios clients
│   ├── paging.ts                 PAGE_SIZE, fetchAllPages
│   ├── queryClient.ts
│   ├── auth.ts                   login, session, 2FA, password reset
│   ├── invitations.ts            sending, revoking and accepting invitations
│   ├── account.ts  accessPolicies.ts  apiKeys.ts  auditLogs.ts  dashboard.ts
│   ├── devices.ts  health.ts  organizations.ts  roles.ts
│   ├── tags.ts  users.ts  workflows.ts
│   └── vaultConfigs.ts  vaultContents.ts  vaultNotes.ts  vaultProjects.ts  vaultSecrets.ts
│
├── assets/styles/                n-auth.css, n-loading.css
│
├── components/
│   ├── AppShell/                 index, Sidebar, Topbar, NavGroup, NavItem,
│   │                             ProfileMenu, TagSelect, PageSkeleton
│   ├── form/                     FormField, FormCard, Input, Textarea, Select,
│   │                             MultiSelect, Switch, OtpInput, SearchInput
│   ├── loading/                  NLoader, NSpinner, ScreenLoader, Skeleton
│   ├── Badge.tsx  ConfirmDialog.tsx  CopyButton.tsx  Dialog.tsx  DropdownMenu.tsx
│   ├── EmailVerificationDialog.tsx  LoadingButton.tsx  Meter.tsx  NLogo.tsx
│   ├── PageHeader.tsx  PageToolbar.tsx  PermissionMatrix.tsx
│   ├── ProfileDetailsFields.tsx  ProfileDetailsView.tsx
│   └── ThemeMenu.tsx  ThemeToggle.tsx  TwoFactorBadges.tsx
│
├── constants/                    routes, config, permissions, countries, styles,
│                                 brand, account, auth, device, vault, workflow
├── data/                         mockAdmin, mockBackend, mockVault, mockWorkflows
├── hooks/                        useVault, useRoles, useTags, useAccount, useAuth,
│                                 useAsyncAction, useSelectedItem, …
│
├── pages/
│   ├── account/
│   │   ├── AccountCard.tsx
│   │   ├── profile/              index, UserDetailsCard, ChangeUsernameDialog,
│   │   │                         EditProfileDialog, PreferencesCard,
│   │   │                         ProfileDetailsCard, ProfileDetailsDialog
│   │   ├── security/             index, AccessCard, AccountSecurityCard,
│   │   │                         ChangePasswordDialog, AntiPhishingDialog
│   │   ├── organization/         index, OrgInfoCard
│   │   └── devices/              index, DevicesCard, LinkDeviceCard, DeviceDetailsDialog
│   ├── admin/
│   │   ├── roles/                RoleDetails, list/, details/, form/
│   │   ├── users/  accessPolicies/  apiKeys/  invitations/   same pattern
│   │   └── auditLogs/  organization/  tags/
│   ├── auth/
│   │   ├── AuthShell/            index, AuthCard, AuthField, AuthBackground,
│   │   │                         AuthPageSkeleton
│   │   └── login/  twoFactor/  securitySetup/  forgotPassword/  invite/
│   ├── overview/                 index, OverviewSkeleton, OverviewStats, …
│   ├── superAdmin/               SuperAdminShell, organizations/
│   ├── vault/
│   │   ├── index.tsx             VaultPage: loading/error states, picks the view
│   │   ├── ExplorerParts.tsx     the vault's shared layout pieces
│   │   ├── DiffView.tsx          used by Conf and Notes
│   │   ├── ProjectView.tsx
│   │   ├── RootView/             index, ProjectDialogs, FolderGlyph
│   │   ├── EnvView/              index, SecretDialogs
│   │   ├── ConfView/             index, ConfigFilePanels
│   │   └── NotesView/            index, NotePanels
│   ├── workflows/                list/, details/
│   └── comingSoon/  notFound/
│
├── routes/                       router, guards, lazyPages
├── store/                        session, sessionToken, theme, sidebar, selectedTag,
│                                 adminKey, vaultExplorerView, vaultToolbarSlot, …
├── types/                        one file per area, plus api.ts
├── utils/                        format, cn, download, apiError, json, device,
│                                 invitation, user, workflow, auditLog, …
└── validation/                   credentials, account, auth, profileDetails, role, user,
                                  vault, invitation, organization, …
```

---

## 8. Checklists

### Adding a page

1. Add the path (and a path builder if it takes parameters) to `constants/routes.ts`.
2. Create `pages/<area>/<page>/index.tsx` exporting `<Name>Page`.
3. Register it in `routes/lazyPages.ts` (loader, export, `ROUTE_LOADERS` entry) and in `routes/router.tsx`.
4. Server data: request functions in `api/<area>.ts`, hooks in `hooks/use<Area>.ts`.
5. Types, constants and validation schemas go in the area files of `types/`, `constants/` and `validation/`.
6. Tests go in `test/` at the same path as the code (see below).

### Before creating any file

1. Search for an existing component, hook, helper or constant that already does the job. Reuse or extend it.
2. Find the area file it belongs in, and add to it rather than creating a new one.
3. Apply the decision tree in section 1.

### Tests

`test/` follows the layout of `src/`: the tests for `src/pages/vault/` live in `test/pages/vault/`, those for `src/hooks/useTags.ts` in `test/hooks/useTags.test.tsx`. Tests that call a real backend live in `test/integration/` as `*.live.test.ts`. When a file moves, move its test to match.

Shared test helpers live at the root of `test/` (`setup.ts`, `testUtils.tsx`). Fixtures used by one test folder stay in that folder (`test/pages/superAdmin/fixtures.ts`). Test fixtures never go in `src/data/`, which is the mock backend.

---

## 9. Enforcement

Rules hold only if a tool checks them. The same checks run at three points:

| When          | What runs                                                                                                   | Set up in                                            |
| ------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `npm run dev` | TypeScript and oxlint; errors show in the terminal and as a browser overlay                                 | `vite.config.ts` (vite-plugin-checker)               |
| `git commit`  | Prettier and oxlint on the staged files, then the project type-check; a lint or type error stops the commit | `.husky/pre-commit`, `lint-staged` in `package.json` |
| Pull request  | `format:check`, `lint`, `typecheck`, `test`, `build`                                                        | `.github/workflows/ci.yml`                           |

The structure rules live in the oxlint config (`npm run lint`):

```jsonc
// .oxlintrc.json
"overrides": [
  {
    // UI never imports from api/ (section 5)
    "files": ["src/pages/**", "src/components/**"],
    "rules": {
      "no-restricted-imports": ["error", { "patterns": [{ "group": ["@/api/*"], "message": "..." }] }]
    }
  }
]
```

This rule is on. A page or component that needs a server call gets a hook for it in `hooks/use<Area>.ts`, even a one-line one (`useCheckUsername`).

- `react/only-export-components` (already on) warns when a component file exports something that isn't a component.
- Add [`knip`](https://knip.dev) to catch unused files and exports, which are harder to spot when logic lives in global folders.

For reviewers: a new hook, helper, schema, constant or type inside `pages/` or `components/` is always a review comment.
