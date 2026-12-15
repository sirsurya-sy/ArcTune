export type ProtectionCapability = 'contextmenu' | 'drag' | 'new-tab' | 'copy' | 'select' | 'all';

const NON_TEXT_INPUT_TYPES = new Set([
  'range',
  'button',
  'submit',
  'reset',
  'checkbox',
  'radio',
  'file',
  'image',
  'color',
  'hidden',
]);

const MEDIA_ASSET_EXTENSION_RE =
  /\.(?:png|jpe?g|webp|gif|svg|avif|ico|bmp|tiff?|mp3|mp4|webm|wav|ogg|m4a|flac)(?:[?#].*)?$/i;

const EXTERNAL_MEDIA_HOST_RE = /^https?:\/\/(?:i\.ytimg\.com|img\.youtube\.com|yt\d+\.ggpht\.com|lh\d+\.googleusercontent\.com)\//i;

const MEDIA_OR_LINK_SELECTOR =
  'a, [role="link"], img, svg, picture, video, audio, canvas, [data-segment-id]';

/** Unwraps Text nodes or elements into the closest Element reference. */
export function resolveProtectionElement(target: EventTarget | null): Element | null {
  if (!target || typeof target !== 'object') return null;
  const maybeNode = target as { nodeType?: number; parentElement?: Element | null };
  if (maybeNode.nodeType === 3) {
    return maybeNode.parentElement ?? null;
  }
  if (maybeNode.nodeType === 1) {
    return target as Element;
  }
  return null;
}

/** Returns true when an event target is explicitly opted in for a given protection exception. */
export function isProtectionAllowedElement(
  target: EventTarget | null,
  capability: Exclude<ProtectionCapability, 'all'>
): boolean {
  const element = resolveProtectionElement(target);
  const container = element?.closest('[data-protection-allow]');
  if (!container) return false;
  const tokens = (container.getAttribute('data-protection-allow') ?? '')
    .split(/\s+/)
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  return tokens.includes('all') || tokens.includes(capability);
}

/**
 * Returns true when the target (or a descendant text node) lives inside a text input,
 * textarea, select, or contenteditable region whose native text interaction must stay intact.
 */
export function isEditableProtectionTarget(target: EventTarget | null): boolean {
  const element = resolveProtectionElement(target);
  if (!element) return false;

  const inputEl = element.closest('input');
  if (inputEl) {
    const inputType = (inputEl.getAttribute('type') ?? 'text').trim().toLowerCase();
    return !NON_TEXT_INPUT_TYPES.has(inputType);
  }

  if (element.closest('textarea, select')) {
    return true;
  }

  const editableHost = element.closest('[contenteditable]');
  if (editableHost) {
    const attr = (editableHost.getAttribute('contenteditable') ?? '').trim().toLowerCase();
    return attr !== 'false';
  }

  return false;
}

/** Returns true if a keyboard shortcut triggers copy, cut, or select-all on protected content. */
export function isCopyCutSelectAllShortcut(event: KeyboardEvent): boolean {
  if (event.altKey) return false;

  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey) {
    return key === 'c' || key === 'x' || key === 'a';
  }

  if (event.ctrlKey && !event.metaKey && !event.shiftKey && key === 'insert') {
    return true;
  }

  if (event.shiftKey && !event.ctrlKey && !event.metaKey && key === 'delete') {
    return true;
  }

  return false;
}

/** Returns true if an href points directly to an image, audio, or video asset rather than an app route. */
export function isMediaAssetHref(href: string | null | undefined): boolean {
  if (!href) return false;
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (/^(?:data:image\/|data:video\/|data:audio\/|blob:)/i.test(trimmed)) {
    return true;
  }
  return MEDIA_ASSET_EXTENSION_RE.test(trimmed) || EXTERNAL_MEDIA_HOST_RE.test(trimmed);
}

/**
 * Installs centralized capture-phase document listeners to block text selection, copy/cut,
 * context menus, media dragging, and opening protected content/images in a new tab across SPAs.
 */
export function installContentProtection(rootDocument: Document = document): () => void {
  const isTextEditableActive = (target: EventTarget | null) =>
    isEditableProtectionTarget(target) || isEditableProtectionTarget(rootDocument.activeElement);

  const onSelectStart = (event: Event) => {
    if (isEditableProtectionTarget(event.target) || isProtectionAllowedElement(event.target, 'select')) {
      return;
    }
    event.preventDefault();
  };

  const onCopyOrCut = (event: ClipboardEvent) => {
    if (isTextEditableActive(event.target) || isProtectionAllowedElement(event.target, 'copy')) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!isCopyCutSelectAllShortcut(event)) return;
    if (isTextEditableActive(event.target) || isProtectionAllowedElement(event.target, 'copy')) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const onContextMenu = (event: MouseEvent) => {
    if (isEditableProtectionTarget(event.target) || isProtectionAllowedElement(event.target, 'contextmenu')) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const onDragStart = (event: DragEvent) => {
    if (isEditableProtectionTarget(event.target) || isProtectionAllowedElement(event.target, 'drag')) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const onMouseDown = (event: MouseEvent) => {
    if (event.button !== 1) return;
    if (isEditableProtectionTarget(event.target) || isProtectionAllowedElement(event.target, 'new-tab')) {
      return;
    }
    event.preventDefault();
  };

  const onAuxClick = (event: MouseEvent) => {
    if (event.button !== 1) return;
    if (isEditableProtectionTarget(event.target) || isProtectionAllowedElement(event.target, 'new-tab')) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const onClick = (event: MouseEvent) => {
    const element = resolveProtectionElement(event.target);
    if (!element) return;

    const anchor = element.closest('a');
    const allowNewTab = isProtectionAllowedElement(event.target, 'new-tab');
    const isModifiedClick = event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1;

    if (isModifiedClick && !allowNewTab && !isEditableProtectionTarget(event.target)) {
      if (anchor || element.closest(MEDIA_OR_LINK_SELECTOR)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
    }

    if (anchor && !allowNewTab) {
      const href = anchor.getAttribute('href');
      const targetAttr = (anchor.getAttribute('target') ?? '').trim().toLowerCase();
      if ((targetAttr && targetAttr !== '_self') || isMediaAssetHref(href)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }
  };

  const captureOptions: AddEventListenerOptions = { capture: true };
  rootDocument.addEventListener('selectstart', onSelectStart, captureOptions);
  rootDocument.addEventListener('copy', onCopyOrCut, captureOptions);
  rootDocument.addEventListener('cut', onCopyOrCut, captureOptions);
  rootDocument.addEventListener('keydown', onKeyDown, captureOptions);
  rootDocument.addEventListener('contextmenu', onContextMenu, captureOptions);
  rootDocument.addEventListener('dragstart', onDragStart, captureOptions);
  rootDocument.addEventListener('mousedown', onMouseDown, captureOptions);
  rootDocument.addEventListener('auxclick', onAuxClick, captureOptions);
  rootDocument.addEventListener('click', onClick, captureOptions);

  return () => {
    rootDocument.removeEventListener('selectstart', onSelectStart, captureOptions);
    rootDocument.removeEventListener('copy', onCopyOrCut, captureOptions);
    rootDocument.removeEventListener('cut', onCopyOrCut, captureOptions);
    rootDocument.removeEventListener('keydown', onKeyDown, captureOptions);
    rootDocument.removeEventListener('contextmenu', onContextMenu, captureOptions);
    rootDocument.removeEventListener('dragstart', onDragStart, captureOptions);
    rootDocument.removeEventListener('mousedown', onMouseDown, captureOptions);
    rootDocument.removeEventListener('auxclick', onAuxClick, captureOptions);
    rootDocument.removeEventListener('click', onClick, captureOptions);
  };
}
