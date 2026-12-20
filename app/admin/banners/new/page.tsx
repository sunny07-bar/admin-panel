"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { compressImageToWebP } from "@/lib/utils/imageCompression";
import { generateUniqueImageFilename } from "@/lib/utils/imageFilename";
import BackButton from "@/components/common/BackButton";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import TextArea from "@/components/form/input/TextArea";
import {
  AccessibilityNotice,
  ValidationErrorSummary,
} from "@/components/common/AccessibilityNotice";
import {
  ADA_GUIDANCE,
  normalizeText,
  validateBannerAccessibility,
} from "@/lib/accessibility-validation";

export default function NewBannerPage() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    subtitle: "",
    cta_label: "",
    cta_link: "",
    display_order: 100,
    is_active: true,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateBannerAccessibility({
      title: formData.title,
      subtitle: formData.subtitle,
      ctaLabel: formData.cta_label,
      ctaLink: formData.cta_link,
      hasImage: Boolean(imageFile),
    });
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setFieldErrors({});
    setLoading(true);

    try {
      let imagePath = null;

      if (imageFile) {
        // Compress and convert to WebP (under 100KB, maintains quality)
        const compressedFile = await compressImageToWebP(imageFile);
        // Generate unique filename to ensure cache busting when images are updated
        const fileName = generateUniqueImageFilename(imageFile.name);
        const filePath = `hero/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("banners")
          .upload(filePath, compressedFile);

        if (uploadError) throw uploadError;
        imagePath = filePath;
      }

      const { error } = await supabase.from("banners").insert({
        ...formData,
        title: normalizeText(formData.title),
        subtitle: normalizeText(formData.subtitle),
        cta_label: normalizeText(formData.cta_label),
        cta_link: normalizeText(formData.cta_link),
        image_path: imagePath,
      });

      if (error) throw error;

      router.push("/banners");
    } catch (error: any) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <BackButton href="/admin/banners" />

      <AccessibilityNotice message={ADA_GUIDANCE.banner} />
      <ValidationErrorSummary errors={fieldErrors} />

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-dark">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <Label htmlFor="title">
                Title <span className="text-red-500">*</span>
              </Label>
              <Input
                id="title"
                required
                value={formData.title}
                placeholder="e.g., Weekend Live Music & Happy Hour"
                error={Boolean(fieldErrors.title)}
                hint={fieldErrors.title}
                onChange={(e) => {
                  setFormData({ ...formData, title: e.target.value });
                  if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: "" }));
                }}
              />
            </div>

            <div>
              <Label htmlFor="subtitle">Subtitle</Label>
              <Input
                id="subtitle"
                value={formData.subtitle}
                placeholder="e.g., Live bands Friday & Saturday 8 PM — No Cover"
                error={Boolean(fieldErrors.subtitle)}
                hint={
                  fieldErrors.subtitle ||
                  "Include key dates, hours, or offers shown on any banner graphic."
                }
                onChange={(e) => {
                  setFormData({ ...formData, subtitle: e.target.value });
                  if (fieldErrors.subtitle) setFieldErrors((prev) => ({ ...prev, subtitle: "" }));
                }}
              />
            </div>

            <div>
              <Label htmlFor="cta_label">CTA Label</Label>
              <Input
                id="cta_label"
                value={formData.cta_label}
                placeholder="e.g., Explore Menu"
                error={Boolean(fieldErrors.cta_label)}
                hint={fieldErrors.cta_label}
                onChange={(e) => {
                  setFormData({ ...formData, cta_label: e.target.value });
                  if (fieldErrors.cta_label) setFieldErrors((prev) => ({ ...prev, cta_label: "" }));
                }}
              />
            </div>

            <div>
              <Label htmlFor="cta_link">CTA Link</Label>
              <Input
                id="cta_link"
                value={formData.cta_link}
                placeholder="e.g., /menu"
                error={Boolean(fieldErrors.cta_link)}
                hint={fieldErrors.cta_link}
                onChange={(e) => {
                  setFormData({ ...formData, cta_link: e.target.value });
                  if (fieldErrors.cta_link) setFieldErrors((prev) => ({ ...prev, cta_link: "" }));
                }}
              />
            </div>

            <div>
              <Label htmlFor="display_order">Display Order</Label>
              <Input
                id="display_order"
                type="number"
                value={formData.display_order}
                onChange={(e) =>
                  setFormData({ ...formData, display_order: parseInt(e.target.value) })
                }
              />
            </div>

            <div>
              <Label htmlFor="image">Image</Label>
              <Input
                id="image"
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              />
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                📐 Recommended: 16:10 aspect ratio (e.g., 1920x1200px) for best display on all devices
              </p>
            </div>
          </div>

          <div className="mt-6">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                className="rounded border-gray-300"
              />
              <span className="text-theme-sm text-gray-700 dark:text-gray-300">Active</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={loading}>
            {loading ? "Creating..." : "Create Banner"}
          </Button>
        </div>
      </form>
    </div>
  );
}

