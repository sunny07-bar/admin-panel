/**
 * Shared ADA / WCAG 2.1 Level A & AA content validation helpers for admin-panel.
 * Prevents blank/vague alt captions (WCAG 1.1.1) and un-transcribed flyer/poster
 * images of text (WCAG 1.4.5) across Gallery, Banners, Offers, Events,
 * Home Features, and Menu Items.
 */

export interface AccessibilityValidationResult {
  valid: boolean;
  error?: string;
  fieldErrors: Record<string, string>;
}

const GENERIC_PLACEHOLDER_PATTERN =
  /^(img|image|photo|pic|picture|snapshot|gallery|banner|hero|slide|slider|offer|promo|flyer|poster|event|food|drink|dish|item|feature|card|menu|test|testing|sample|demo|untitled|placeholder|none|n\/a|na|tbd|asdf+|xxx+)(\s*[-_#]?\s*\d+)*$/i;

const VAGUE_GALLERY_PHRASE_PATTERN =
  /^(cool|best|good|nice|great|awesome|amazing|fun|new|my|our|the)\s+(events?|food|foods|drinks?|photos?|pics?|pictures?|images?|shots?|moments?|vibes?|music|nights?)(\s*[-_#]?\s*\d+)*$/i;

export const ADA_GUIDANCE = {
  gallery:
    "WCAG 1.1.1: Every gallery photo requires a clear caption describing who, what, or where is shown (at least 10 characters and 2 words). Avoid vague labels like 'cool events', 'best food', or 'image 1'.",
  banner:
    "WCAG 1.1.1 & 1.4.5: Screen readers read Title and Subtitle instead of text embedded in banner artwork. Always type headlines, dates, hours, or promo highlights in Title and Subtitle.",
  offer:
    "WCAG 1.1.1 & 1.4.5: When uploading an offer image or promo graphic, write all discount amounts, eligible items, promo codes, and dates/times into Description as text.",
  event:
    "WCAG 1.1.1 & 1.4.5: When uploading an event poster or flyer image, type all key flyer details (performers, doors/set times, cover/ticket prices, specials, and age rules) into Description.",
  homeFeature:
    "WCAG 1.1.1 & 1.4.5: Use clean photography rather than dense text flyers on Home Feature cards. The Title acts as both the visible label and accessible image description.",
  menuItem:
    "WCAG 1.1.1 & 1.4.5: Upload clean dish/drink photos without text overlays. Put ingredients, spice/allergen notes, portion count, or combo details into Description text.",
} as const;

export function normalizeText(value?: string | null): string {
  return (value ?? "").trim().replace(/\s+/g, " ");
}

function stripPunctuation(value: string): string {
  return value
    .replace(/[.,!?;:'"()[\]{}]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function countMeaningfulWords(value: string): number {
  const cleaned = stripPunctuation(value);
  if (!cleaned) return 0;
  return cleaned.split(" ").filter((word) => /[a-z0-9]/i.test(word)).length;
}

export function isGenericPlaceholder(value: string): boolean {
  const cleaned = stripPunctuation(value);
  if (!cleaned) return true;
  return GENERIC_PLACEHOLDER_PATTERN.test(cleaned);
}

export function validateGalleryCaption(caption: string): string | null {
  const trimmed = normalizeText(caption);
  if (!trimmed) {
    return "Caption is required for ADA compliance (WCAG 1.1.1). Describe what is shown in the photo.";
  }

  const cleaned = stripPunctuation(trimmed);
  if (isGenericPlaceholder(trimmed) || VAGUE_GALLERY_PHRASE_PATTERN.test(cleaned)) {
    return "Please describe the actual scene or dish (avoid vague captions like 'cool events', 'best food', or 'image 1').";
  }

  if (trimmed.length < 10 || countMeaningfulWords(trimmed) < 2) {
    return "Caption must be at least 10 characters and 2 words (e.g., 'Live rock band performing on stage under blue spotlights').";
  }

  return null;
}

export function validateDescriptiveLabel(
  value: string,
  fieldLabel: string,
  minLength = 4
): string | null {
  const trimmed = normalizeText(value);
  if (!trimmed) {
    return `${fieldLabel} is required for ADA accessibility.`;
  }

  if (isGenericPlaceholder(trimmed)) {
    return `${fieldLabel} cannot be a generic placeholder (e.g., 'image', 'banner', or 'test'). Enter a clear, descriptive label.`;
  }

  if (trimmed.length < minLength) {
    return `${fieldLabel} must be at least ${minLength} characters.`;
  }

  return null;
}

function buildResult(fieldErrors: Record<string, string>): AccessibilityValidationResult {
  const messages = Object.values(fieldErrors);
  return {
    valid: messages.length === 0,
    error: messages[0],
    fieldErrors,
  };
}

export function validateGalleryAccessibility(input: {
  caption: string;
  hasImage: boolean;
}): AccessibilityValidationResult {
  const fieldErrors: Record<string, string> = {};

  if (!input.hasImage) {
    fieldErrors.image = "Please select a gallery image to upload.";
  }

  const captionError = validateGalleryCaption(input.caption);
  if (captionError) {
    fieldErrors.caption = captionError;
  }

  return buildResult(fieldErrors);
}

export function validateBannerAccessibility(input: {
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
  hasImage: boolean;
}): AccessibilityValidationResult {
  const fieldErrors: Record<string, string> = {};
  const titleError = validateDescriptiveLabel(input.title, "Banner title", 4);
  if (titleError) {
    fieldErrors.title = titleError;
  }

  const subtitleTrimmed = normalizeText(input.subtitle);
  const titleTrimmed = normalizeText(input.title);
  if (subtitleTrimmed && isGenericPlaceholder(subtitleTrimmed)) {
    fieldErrors.subtitle = "Subtitle cannot be placeholder text.";
  } else if (
    input.hasImage &&
    !subtitleTrimmed &&
    !titleError &&
    (titleTrimmed.length < 8 || countMeaningfulWords(titleTrimmed) < 2)
  ) {
    fieldErrors.subtitle =
      "When a banner image is attached, add a descriptive Subtitle or use a Title of at least 2 words (8+ characters) so screen readers explain what the banner promotes.";
  }

  const ctaLabelTrimmed = normalizeText(input.ctaLabel);
  const ctaLinkTrimmed = normalizeText(input.ctaLink);
  if (ctaLabelTrimmed && !ctaLinkTrimmed) {
    fieldErrors.cta_link = "Provide a CTA Link URL when setting a CTA button label.";
  }
  if (!ctaLabelTrimmed && ctaLinkTrimmed) {
    fieldErrors.cta_label =
      "Provide a descriptive CTA Label (e.g., 'View Menu' or 'Reserve Now') for this button link.";
  }

  return buildResult(fieldErrors);
}

export function validateOfferAccessibility(input: {
  title: string;
  description: string;
  hasImage: boolean;
}): AccessibilityValidationResult {
  const fieldErrors: Record<string, string> = {};
  const titleError = validateDescriptiveLabel(input.title, "Offer title", 4);
  if (titleError) {
    fieldErrors.title = titleError;
  }

  const descTrimmed = normalizeText(input.description);
  if (input.hasImage) {
    if (!descTrimmed) {
      fieldErrors.description =
        "Description is required when an offer image is attached (WCAG 1.4.5). Include the offer details, dates, and terms as text.";
    } else if (
      isGenericPlaceholder(descTrimmed) ||
      descTrimmed.length < 15 ||
      countMeaningfulWords(descTrimmed) < 3
    ) {
      fieldErrors.description =
        "Description must explain the offer graphic details in plain text (at least 15 characters and 3 words).";
    }
  } else if (descTrimmed && isGenericPlaceholder(descTrimmed)) {
    fieldErrors.description = "Description cannot be generic placeholder text.";
  }

  return buildResult(fieldErrors);
}

export function validateEventAccessibility(input: {
  title: string;
  description: string;
  hasImage: boolean;
}): AccessibilityValidationResult {
  const fieldErrors: Record<string, string> = {};
  const titleError = validateDescriptiveLabel(input.title, "Event title", 4);
  if (titleError) {
    fieldErrors.title = titleError;
  }

  const descTrimmed = normalizeText(input.description);
  if (input.hasImage) {
    if (!descTrimmed) {
      fieldErrors.description =
        "Description is required when an event poster/image is attached (WCAG 1.4.5). Type all flyer info (lineup, hours, prices, specials) here.";
    } else if (
      isGenericPlaceholder(descTrimmed) ||
      descTrimmed.length < 15 ||
      countMeaningfulWords(descTrimmed) < 3
    ) {
      fieldErrors.description =
        "Description must summarize the event poster details (at least 15 characters and 3 words).";
    }
  } else if (descTrimmed && isGenericPlaceholder(descTrimmed)) {
    fieldErrors.description = "Description cannot be generic placeholder text.";
  }

  return buildResult(fieldErrors);
}

export function validateHomeFeatureAccessibility(input: {
  title: string;
  hasImage: boolean;
  requireImage?: boolean;
}): AccessibilityValidationResult {
  const fieldErrors: Record<string, string> = {};
  const titleError = validateDescriptiveLabel(input.title, "Feature title", 4);
  if (titleError) {
    fieldErrors.title = titleError;
  }

  if (input.requireImage && !input.hasImage) {
    fieldErrors.image = "Please select a card image.";
  }

  return buildResult(fieldErrors);
}

export function validateMenuItemAccessibility(input: {
  name: string;
  description: string;
}): AccessibilityValidationResult {
  const fieldErrors: Record<string, string> = {};
  const nameError = validateDescriptiveLabel(input.name, "Item name", 2);
  if (nameError) {
    fieldErrors.name = nameError;
  }

  const descTrimmed = normalizeText(input.description);
  if (descTrimmed && isGenericPlaceholder(descTrimmed)) {
    fieldErrors.description =
      "Description cannot be generic placeholder text. Enter actual dish details or leave blank.";
  }

  return buildResult(fieldErrors);
}
