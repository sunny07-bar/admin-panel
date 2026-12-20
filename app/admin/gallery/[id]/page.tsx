"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { compressImageToWebP } from "@/lib/utils/imageCompression";
import { generateUniqueImageFilename } from "@/lib/utils/imageFilename";
import { getImageUrl } from "@/lib/utils/image-utils";
import BackButton from "@/components/common/BackButton";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import TextArea from "@/components/form/input/TextArea";
import Select from "@/components/form/Select";
import {
  AccessibilityNotice,
  ValidationErrorSummary,
} from "@/components/common/AccessibilityNotice";
import {
  ADA_GUIDANCE,
  normalizeText,
  validateGalleryAccessibility,
} from "@/lib/accessibility-validation";

export default function EditGalleryImagePage() {
  const router = useRouter();
  const params = useParams();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [formData, setFormData] = useState({
    caption: "",
    category: "other" as "food" | "ambience" | "events" | "parties" | "other",
    display_order: 100,
    is_active: true,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [originalImagePath, setOriginalImagePath] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchImage();
  }, [params.id]);

  const fetchImage = async () => {
    const { data, error } = await supabase
      .from("gallery_images")
      .select("*")
      .eq("id", params.id)
      .single();

    if (data) {
      setFormData({
        caption: data.caption || "",
        category: data.category || "other",
        display_order: data.display_order || 100,
        is_active: data.is_active ?? true,
      });
      if (data.image_path) {
        setOriginalImagePath(data.image_path);
        setCurrentImage(
          getImageUrl(data.image_path, 'gallery') || ''
        );
      }
    }
    setFetching(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateGalleryAccessibility({
      caption: formData.caption,
      hasImage: Boolean(imageFile || currentImage || originalImagePath),
    });
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setFieldErrors({});
    setLoading(true);

    try {
      let imagePath = originalImagePath;

      if (imageFile) {
        // Delete old image if exists
        if (originalImagePath) {
          // Clean the path: remove URL parts if present, otherwise use as-is
          let cleanPath = originalImagePath;
          if (originalImagePath.includes('/storage/v1/object/public/gallery/')) {
            cleanPath = originalImagePath.split('/storage/v1/object/public/gallery/')[1];
          }
          cleanPath = cleanPath.split('?')[0];
          
          console.log("Deleting old gallery image:", cleanPath, "from bucket: gallery");
          await supabase.storage.from("gallery").remove([cleanPath]);
        }

        // Compress and convert to WebP
        // Compress and convert to WebP (under 100KB, maintains quality)
        const compressedFile = await compressImageToWebP(imageFile);
        // Generate NEW unique filename so browser fetches updated image (cache busting)
        const fileName = generateUniqueImageFilename(imageFile.name);
        const filePath = `${formData.category}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("gallery")
          .upload(filePath, compressedFile);

        if (uploadError) throw uploadError;
        imagePath = filePath;
      }

      const { error } = await supabase
        .from("gallery_images")
        .update({
          ...formData,
          caption: normalizeText(formData.caption),
          image_path: imagePath,
        })
        .eq("id", params.id);

      if (error) throw error;

      router.refresh();
      router.push("/gallery");
    } catch (error: any) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="space-y-6">
        <BackButton href="/admin/gallery" />
        <div className="text-center py-12">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackButton href="/admin/offers" />

      <AccessibilityNotice message={ADA_GUIDANCE.gallery} />
      <ValidationErrorSummary errors={fieldErrors} />

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-dark">
          {currentImage && (
            <div className="mb-6">
              <Label>Current Image</Label>
              <img 
                src={currentImage.split('?')[0]} 
                alt="Current" 
                className="mt-2 h-48 w-48 rounded object-cover" 
                key={Date.now()}
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <Label htmlFor="image">New Image (optional)</Label>
              <Input
                id="image"
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setImageFile(file);
                  if (file) {
                    // Preview new image immediately
                    const reader = new FileReader();
                    reader.onload = (e) => {
                      setCurrentImage(e.target?.result as string);
                    };
                    reader.readAsDataURL(file);
                  }
                }}
              />
            </div>

            <div>
              <Label htmlFor="category">Category</Label>
              <Select
                id="category"
                options={[
                  { value: "food", label: "Food" },
                  { value: "ambience", label: "Ambience" },
                  { value: "events", label: "Events" },
                  { value: "parties", label: "Parties" },
                  { value: "other", label: "Other" },
                ]}
                value={formData.category}
                onChange={(value) => setFormData({ ...formData, category: value as any })}
              />
            </div>

            <div>
              <Label htmlFor="caption">
                Caption (Alt Text for Screen Readers) <span className="text-red-500">*</span>
              </Label>
              <TextArea
                id="caption"
                required
                value={formData.caption}
                placeholder="e.g., Live four-piece band playing under blue spotlights in the dining room"
                error={Boolean(fieldErrors.caption)}
                hint={
                  fieldErrors.caption ||
                  `Required (min 10 chars, 2+ words). Current length: ${normalizeText(formData.caption).length} chars.`
                }
                onChange={(value) => {
                  setFormData({ ...formData, caption: value });
                  if (fieldErrors.caption) {
                    setFieldErrors((prev) => ({ ...prev, caption: "" }));
                  }
                }}
                rows={3}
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
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading}>
            {loading ? "Updating..." : "Update Image"}
          </Button>
        </div>
      </form>
    </div>
  );
}

