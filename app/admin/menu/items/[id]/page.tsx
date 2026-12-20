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
import {
  ensureUniqueMenuItemSlug,
  revalidateWebsitePath,
} from "@/lib/utils/menuSlug";
import {
  AccessibilityNotice,
  ValidationErrorSummary,
} from "@/components/common/AccessibilityNotice";
import {
  ADA_GUIDANCE,
  normalizeText,
  validateMenuItemAccessibility,
} from "@/lib/accessibility-validation";

export default function EditMenuItemPage() {
  const router = useRouter();
  const params = useParams();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [categories, setCategories] = useState<any[]>([]);
  const [variants, setVariants] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    category_id: "",
    name: "",
    slug: "",
    description: "",
    base_price: "",
    is_veg: false,
    spicy_level: 0,
    is_featured: false,
    is_available: true,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [originalImagePath, setOriginalImagePath] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchData = async () => {
      const [itemResult, categoriesResult, variantsResult] = await Promise.all([
        supabase.from("menu_items").select("*").eq("id", params.id).single(),
        supabase.from("menu_categories").select("id, name").eq("is_active", true),
        supabase.from("menu_item_variants").select("*").eq("item_id", params.id),
      ]);

      if (itemResult.data) {
        const item = itemResult.data;
        setFormData({
          category_id: item.category_id,
          name: item.name || "",
          slug: item.slug || "",
          description: item.description || "",
          base_price: item.base_price?.toString() || "",
          is_veg: item.is_veg || false,
          spicy_level: item.spicy_level || 0,
          is_featured: item.is_featured || false,
          is_available: item.is_available ?? true,
        });
        if (item.image_path) {
          setOriginalImagePath(item.image_path);
          setCurrentImage(
            getImageUrl(item.image_path, 'menu-items') || ''
          );
        }
      }
      if (categoriesResult.data) setCategories(categoriesResult.data);
      if (variantsResult.data) setVariants(variantsResult.data);
      setFetching(false);
    };

    fetchData();
  }, [params.id, supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateMenuItemAccessibility({
      name: formData.name,
      description: formData.description,
    });
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setFieldErrors({});
    setLoading(true);

    try {
      let imagePath: string | null = originalImagePath;

      if (imageFile) {
        // Delete old image if exists
        if (originalImagePath) {
          // Clean the path: remove URL parts if present, otherwise use as-is
          let cleanPath = originalImagePath;
          if (originalImagePath.includes('/storage/v1/object/public/menu-items/')) {
            cleanPath = originalImagePath.split('/storage/v1/object/public/menu-items/')[1];
          }
          cleanPath = cleanPath.split('?')[0];
          
          console.log("Deleting old menu item image:", cleanPath, "from bucket: menu-items");
          await supabase.storage.from("menu-items").remove([cleanPath]);
        }

        // Compress and convert to WebP
        // Compress and convert to WebP (under 100KB, maintains quality)
        const compressedFile = await compressImageToWebP(imageFile);
        // Generate NEW unique filename so browser fetches updated image (cache busting)
        const fileName = generateUniqueImageFilename(imageFile.name);
        const filePath = `items/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("menu-items")
          .upload(filePath, compressedFile);

        if (uploadError) throw uploadError;
        imagePath = filePath;
      }

      const itemId = Array.isArray(params.id) ? params.id[0] : params.id;
      const uniqueSlug = await ensureUniqueMenuItemSlug(
        supabase,
        formData.slug || formData.name,
        formData.category_id,
        itemId
      );

      const parsedPrice = formData.base_price !== "" ? parseFloat(formData.base_price) : NaN;
      const parsedSpicy = parseInt(formData.spicy_level.toString(), 10);

      const { error } = await supabase
        .from("menu_items")
        .update({
          ...formData,
          name: normalizeText(formData.name),
          description: formData.description.trim(),
          slug: uniqueSlug,
          base_price: !Number.isNaN(parsedPrice) ? parsedPrice : null,
          spicy_level: Number.isNaN(parsedSpicy) ? 0 : Math.min(3, Math.max(0, parsedSpicy)),
          image_path: imagePath,
        })
        .eq("id", params.id);

      if (error) throw error;

      revalidateWebsitePath("/menu");
      router.refresh();
      router.push("/admin/menu/items");
    } catch (error: any) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return <div>Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <BackButton href="/admin/menu/items" />

      <AccessibilityNotice message={ADA_GUIDANCE.menuItem} />
      <ValidationErrorSummary errors={fieldErrors} />

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-dark">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <Label htmlFor="category_id">Category</Label>
              <select
                id="category_id"
                value={formData.category_id}
                onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                className="w-full rounded-lg border border-gray-200 px-4 py-2.5 text-theme-sm dark:border-gray-800 dark:bg-gray-900"
                required
              >
                <option value="">Select category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Label htmlFor="name">
                Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                value={formData.name}
                placeholder="e.g., Buffalo Chicken Flatbread"
                error={Boolean(fieldErrors.name)}
                hint={fieldErrors.name}
                onChange={(e) => {
                  setFormData({ ...formData, name: e.target.value });
                  if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: "" }));
                }}
                required
              />
            </div>

            <div>
              <Label htmlFor="slug">Slug</Label>
              <Input
                id="slug"
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                required
              />
            </div>

            <div>
              <Label htmlFor="base_price">Base Price</Label>
              <Input
                id="base_price"
                type="number"
                step={0.01}
                value={formData.base_price || ""}
                onChange={(e) => setFormData({ ...formData, base_price: e.target.value })}
              />
            </div>

            <div className="md:col-span-2">
              <Label htmlFor="description">Description</Label>
              <TextArea
                id="description"
                value={formData.description}
                placeholder="e.g., 6 crispy wings tossed in mild or hot buffalo sauce, served with celery and ranch"
                error={Boolean(fieldErrors.description)}
                hint={
                  fieldErrors.description ||
                  "Include key ingredients, allergen notes, portion count, or combo details."
                }
                onChange={(value) => {
                  setFormData({ ...formData, description: value });
                  if (fieldErrors.description) {
                    setFieldErrors((prev) => ({ ...prev, description: "" }));
                  }
                }}
                rows={4}
              />
            </div>

            <div>
              <Label htmlFor="spicy_level">Spicy Level (0-3)</Label>
              <Input
                id="spicy_level"
                type="number"
                min="0"
                max="3"
                value={formData.spicy_level}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setFormData({ ...formData, spicy_level: Number.isNaN(val) ? 0 : val });
                }}
              />
            </div>

            <div>
              <Label htmlFor="image">Image</Label>
              {currentImage && (
                <img 
                  src={currentImage.split('?')[0]} 
                  alt="Current" 
                  className="mb-2 h-32 w-32 rounded object-cover" 
                  key={Date.now()}
                />
              )}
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

            <div className="flex gap-6">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.is_veg}
                  onChange={(e) => setFormData({ ...formData, is_veg: e.target.checked })}
                  className="rounded border-gray-300"
                />
                <span className="text-theme-sm text-gray-700 dark:text-gray-300">Vegetarian</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.is_featured}
                  onChange={(e) => setFormData({ ...formData, is_featured: e.target.checked })}
                  className="rounded border-gray-300"
                />
                <span className="text-theme-sm text-gray-700 dark:text-gray-300">Featured</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.is_available}
                  onChange={(e) => setFormData({ ...formData, is_available: e.target.checked })}
                  className="rounded border-gray-300"
                />
                <span className="text-theme-sm text-gray-700 dark:text-gray-300">Available</span>
              </label>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-dark">
          <h3 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">Variants</h3>
          <div className="space-y-4">
            {variants.map((variant) => (
              <div key={variant.id} className="flex items-center gap-4 rounded-lg border border-gray-200 p-4 dark:border-gray-800">
                <div className="flex-1">
                  <p className="font-medium text-gray-900 dark:text-white">{variant.name}</p>
                  <p className="text-theme-sm text-gray-600 dark:text-gray-400">${variant.price}</p>
                </div>
                <Button variant="outline" size="sm">
                  Edit
                </Button>
              </div>
            ))}
            <Button variant="outline" size="sm">
              Add Variant
            </Button>
          </div>
        </div>

        <div className="flex justify-end gap-4">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading}>
            {loading ? "Updating..." : "Update Item"}
          </Button>
        </div>
      </form>
    </div>
  );
}

