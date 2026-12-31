import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import { ProjectId } from "@t3tools/contracts/baseSchemas";
import { WS_METHODS } from "@t3tools/contracts/rpc";
import type * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

// The draft route loads ChatView lazily; importing it here keeps its first transform out of the test's timeout.
import "~/components/ChatView";
import { DraftId, useComposerDraftStore } from "~/composerDraftStore";
import {
  ENVIRONMENT_ID,
  PROJECT_ID,
  answerRpc,
  installFakeEnvironment,
  threadWithHistory,
  type FakeDriver,
} from "../../../test/fakeEnvironment";
import { openApp } from "../../../test/openApp";

// The socket is the only fake layer.
vi.mock(
  "../../../../../packages/client-runtime/src/connection/driver.ts",
  async (importOriginal) => {
    const [actual, { fakeDriver }, Layer] = await Promise.all([
      importOriginal<{ readonly ConnectionDriver: Context.Key<unknown, FakeDriver> }>(),
      import("../../../test/fakeEnvironment"),
      import("effect/Layer"),
    ]);
    return { ...actual, layer: Layer.succeed(actual.ConnectionDriver, fakeDriver) };
  },
);

it("starting without a project leaves the picker in the breadcrumb and focuses the composer", async () => {
  const scratchProjectId = ProjectId.make("project-scratch");
  using _environment = installFakeEnvironment([], {
    extraProjects: [{ id: scratchProjectId, title: "scratch" }],
    scratchWorkspaceRoot: "/workspace/scratch",
  });
  using _scratchRpc = answerRpc(WS_METHODS.projectsEnsureScratch, () =>
    Effect.succeed({ projectId: scratchProjectId }),
  );

  const emptyDraft = DraftId.make("draft-scratch-focus-empty");
  useComposerDraftStore
    .getState()
    .setProjectDraftThreadId(scopeProjectRef(ENVIRONMENT_ID, PROJECT_ID), emptyDraft);

  await using _app = await openApp(`/draft/${emptyDraft}`);

  const breadcrumb = page.getByRole("navigation", { name: "Thread breadcrumb" });
  await expect.element(breadcrumb.getByRole("combobox")).toBeVisible();
  document.querySelector<HTMLElement>("[data-draft-project-trigger]")!.click();
  await userEvent.click(page.getByRole("option", { name: "No project" }));

  await expect
    .element(page.getByRole("heading", { name: "What should we work on?" }))
    .toBeVisible();
  await expect.element(breadcrumb.getByRole("combobox")).toHaveAccessibleName("No project");
  expect(document.querySelector("[data-draft-project-trigger]")).toBeNull();
  await expect.element(page.getByTestId("composer-editor")).toHaveFocus();
});

it("lays a right-to-left project name out right to left in the project tooltip", async () => {
  const rtlProjectId = ProjectId.make("project-rtl");
  const projectTitle = "مشروع لوحة التحكم الرئيسية (النسخة 2)";
  using _environment = installFakeEnvironment([], {
    extraProjects: [{ id: rtlProjectId, title: projectTitle }],
  });

  const draftId = DraftId.make("draft-rtl-project-tooltip");
  useComposerDraftStore
    .getState()
    .setProjectDraftThreadId(scopeProjectRef(ENVIRONMENT_ID, rtlProjectId), draftId);

  await using _app = await openApp(`/draft/${draftId}`);

  const trigger = page.getByRole("combobox", { name: projectTitle }).last();
  await expect.element(trigger).toBeVisible();
  await trigger.hover();

  const tooltip = page.getByText(projectTitle, { exact: true }).last();
  await vi.waitFor(() => {
    expect(tooltip.element().closest("[data-slot='tooltip-popup']")).not.toBeNull();
  });
  expect(tooltip.element().closest("[dir]")?.getAttribute("dir")).toBe("rtl");
});

it("changes project from the breadcrumb, for a draft and from a started thread", async () => {
  const otherProjectId = ProjectId.make("project-other");
  const thread = threadWithHistory("thread-breadcrumb", 1);
  using _environment = installFakeEnvironment([thread], {
    extraProjects: [{ id: otherProjectId, title: "other" }],
  });
  const draftId = DraftId.make("draft-breadcrumb-project");
  const drafts = useComposerDraftStore.getState();
  drafts.setProjectDraftThreadId(scopeProjectRef(ENVIRONMENT_ID, PROJECT_ID), draftId);
  drafts.setPrompt(draftId, "Keep this text");

  await using app = await openApp(`/draft/${draftId}`);
  const { router } = app;
  const picker = () =>
    page.getByRole("navigation", { name: "Thread breadcrumb" }).getByRole("combobox");

  await expect.element(picker()).toBeVisible();
  picker().element().focus();
  await userEvent.keyboard("{Enter}");
  await userEvent.click(page.getByRole("option", { name: "other" }));
  await expect.element(picker()).toHaveAccessibleName("other");
  expect(useComposerDraftStore.getState().getDraftSession(draftId)?.projectId).toBe(otherProjectId);
  expect(useComposerDraftStore.getState().getComposerDraft(draftId)?.prompt).toBe("Keep this text");

  await router.navigate({ to: `/${ENVIRONMENT_ID}/${thread.id}` as never });
  await expect.element(picker()).not.toHaveAccessibleName("other");
  await userEvent.click(picker());
  await userEvent.click(page.getByRole("option", { name: "other" }));
  await vi.waitFor(() => expect(router.state.location.pathname).toMatch(/^\/draft\//));
  await expect.element(picker()).toHaveAccessibleName("other");
});
