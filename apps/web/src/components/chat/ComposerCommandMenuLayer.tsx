import { type ReactNode, useDeferredValue, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { observeResize } from "~/lib/observeResize";
import { usePortalContainer } from "../ui/portal-container";

type ComposerCommandMenuPosition = {
  bottom: number;
  left: number;
  maxHeight: number;
  width: number;
};

const FLOATING_GAP_PX = 8;
const FLOATING_WIDTH_PX = 350;
/** Aligne le texte des lignes du menu, pas le bord de la carte, sur le « / ». */
const FLOATING_TEXT_INSET_PX = 16;

function slashRect(view: Window, composer: HTMLElement, queryLength: number): DOMRect | null {
  const selection = view.getSelection();
  const node = selection?.focusNode;
  if (!selection || !(node instanceof Text) || !composer.contains(node)) return null;
  const start = selection.focusOffset - queryLength - 1;
  if (start < 0 || node.data[start] !== "/") return null;
  const range = node.ownerDocument.createRange();
  range.setStart(node, start);
  range.setEnd(node, start + 1);
  const rect = range.getBoundingClientRect();
  return rect.height > 0 ? rect : null;
}

function composerCommandMenuPositionsEqual(
  a: ComposerCommandMenuPosition,
  b: ComposerCommandMenuPosition,
): boolean {
  return (
    a.bottom === b.bottom && a.left === b.left && a.maxHeight === b.maxHeight && a.width === b.width
  );
}

/** Mounts the layer one deferred render after `open` turns true, so the keystroke that opened it paints first. */
export function DeferredComposerCommandMenuLayer({
  open,
  ...props
}: Parameters<typeof ComposerCommandMenuLayer>[0] & { open: boolean }) {
  const mounted = useDeferredValue(open, false);
  return open && mounted ? <ComposerCommandMenuLayer {...props} /> : null;
}

export function ComposerCommandMenuLayer(props: {
  anchor: HTMLElement | null;
  children: ReactNode;
  /** Keeps the 96px floor past the window top: the stash then loses its header, not its entries. */
  canOverflowTop?: boolean;
  /** J3 : une petite carte posée sur le « / », au lieu du tiroir large comme la saisie. */
  floating?: boolean;
  /** Ce qui est tapé après le « / » : il situe le « / » avant le curseur. */
  query?: string;
}) {
  const { anchor, canOverflowTop = false, floating = false, query = "" } = props;
  const [position, setPosition] = useState<ComposerCommandMenuPosition | null>(null);
  const portalContainer = usePortalContainer();

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- positions the menu from the composer's DOM rect, tracking window resize, scroll and ancestor resizes
  useLayoutEffect(() => {
    if (!anchor) return;
    // A thread pop-out shows the composer in another window than the one running this code.
    const view = anchor.ownerDocument.defaultView ?? window;

    const updatePosition = () => {
      const form = anchor.closest<HTMLElement>('[data-chat-composer-form="true"]');
      const mainSurface = form?.querySelector<HTMLElement>(
        '[data-chat-composer-main-surface="true"]',
      );
      const rect = (mainSurface ?? form ?? anchor).getBoundingClientRect();
      const rootFontSizePx =
        Number.parseFloat(view.getComputedStyle(view.document.documentElement).fontSize) || 16;
      const drawerInsetRem = Number.parseFloat(
        view.getComputedStyle(form ?? anchor).getPropertyValue("--chat-composer-drawer-inset"),
      );
      const drawerInset = drawerInsetRem * rootFontSizePx;
      const width = rect.width - drawerInset * 2;
      if (width <= 0) {
        setPosition(null);
        return;
      }
      const slash = floating ? slashRect(view, form ?? anchor, query.length) : null;
      const floatingWidth = Math.min(width, FLOATING_WIDTH_PX);
      const composerOverlap = floating ? -FLOATING_GAP_PX : rootFontSizePx + 1;
      const spaceAbove = (slash?.top ?? rect.top) + composerOverlap;
      const bottom = view.innerHeight - spaceAbove;
      const floorHeight = Math.max(96, spaceAbove - 24);
      const maxHeight = canOverflowTop ? floorHeight : Math.min(floorHeight, view.innerHeight);
      const next = {
        // With too little room above, the menu slides down over the composer instead of past the window top.
        bottom: canOverflowTop ? bottom : Math.min(bottom, view.innerHeight - maxHeight),
        left: slash
          ? Math.max(
              rect.left,
              Math.min(slash.left - FLOATING_TEXT_INSET_PX, rect.right - floatingWidth),
            )
          : rect.left + drawerInset,
        maxHeight,
        width: floating ? floatingWidth : width,
      };
      setPosition((current) =>
        current && composerCommandMenuPositionsEqual(current, next) ? current : next,
      );
    };

    updatePosition();
    view.addEventListener("resize", updatePosition);
    view.addEventListener("scroll", updatePosition, true);

    const observed: Element[] = [anchor];
    for (let element = anchor.parentElement; element; element = element.parentElement) {
      observed.push(element);
    }
    const stopObserving = observeResize(observed, updatePosition);

    return () => {
      stopObserving();
      view.removeEventListener("resize", updatePosition);
      view.removeEventListener("scroll", updatePosition, true);
    };
  }, [anchor, canOverflowTop, floating, query]);

  if (!anchor || !position) return null;

  return createPortal(
    // An open modal (such as a sheet at z-(--z-sheet)) marks the page aria-hidden; hide with it so z-50 can't paint over.
    <div
      className="pointer-events-auto fixed z-50 flex flex-col aria-hidden:hidden"
      data-composer-drawer-layer="true"
      style={{
        bottom: position.bottom,
        left: position.left,
        maxHeight: position.maxHeight,
        width: position.width,
      }}
    >
      {props.children}
    </div>,
    portalContainer ?? document.body,
  );
}
