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
import { revalidateWebsitePath } from "@/lib/utils/menuSlug";
import {
  AccessibilityNotice,
  ValidationErrorSummary,
} from "@/components/common/AccessibilityNotice";
import {
  ADA_GUIDANCE,
  normalizeText,
  validateHomeFeatureAccessibility,
} from "@/lib/accessibility-validation";

export default function NewHomeFeaturePage() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    link: "",
    display_order: 100,
    is_active: true,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [linkType, setLinkType] = useState<'none' | 'route' | 'custom'>('none');
  const [customLink, setCustomLink] = useState('');

  const [menuType, setMenuType] = useState<'default' | 'food' | 'drink' | 'happy-hour'>('default');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const routes = [
    { value: '/', label: 'Home' },
    { value: '/menu', label: 'Menu' },
    { value: '/events', label: 'Events' },
    { value: '/reservations', label: 'Reservations' },
    { value: '/about', label: 'About' },
    { value: '/contact', label: 'Contact' },
    { value: '/gallery', label: 'Gallery' },
    { value: '/offers', label: 'Offers' },
    { value: '/order', label: 'Order' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateHomeFeatureAccessibility({
      title: formData.title,
      hasImage: Boolean(imageFile),
      requireImage: true,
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
        // Compress and convert to WebP
        const compressedFile = await compressImageToWebP(imageFile);
        const fileName = generateUniqueImageFilename(imageFile.name);
        const filePath = `features/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("home-features")
          .upload(filePath, compressedFile);

        if (uploadError) throw uploadError;
        imagePath = filePath;
      }

      // Determine the final link value based on linkType
      let finalLink = '';
      if (linkType === 'route') {
        finalLink = formData.link;
        // Append query param if menu route and type is selected
        if (finalLink === '/menu' && menuType !== 'default') {
          finalLink = `${finalLink}?type=${menuType}`;
        }
      } else if (linkType === 'custom') {
        finalLink = customLink;
      }

      const { error } = await supabase.from("home_features").insert({
        ...formData,
        title: normalizeText(formData.title),
        link: finalLink || null,
        image_path: imagePath,
      });

      if (error) throw error;

      revalidateWebsitePath("/");
      router.push("/admin/home-features");
    } catch (error: any) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <BackButton href="/admin/home-features" />

      <AccessibilityNotice message={ADA_GUIDANCE.homeFeature} />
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
                value={formData.title}
                placeholder="e.g., Daily Happy Hour"
                error={Boolean(fieldErrors.title)}
                hint={fieldErrors.title}
                onChange={(e) => {
                  setFormData({ ...formData, title: e.target.value });
                  if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: "" }));
                }}
                required
              />
            </div>

            <div>
              <Label htmlFor="display_order">Display Order</Label>
              <Input
                id="display_order"
                type="number"
                value={formData.display_order}
                onChange={(e) =>
                  setFormData({ ...formData, display_order: parseInt(e.target.value) || 100 })
                }
              />
            </div>

            <div className="md:col-span-2">
              <Label>Link (Optional)</Label>
              <div className="space-y-3 mt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="linkType"
                    value="none"
                    checked={linkType === 'none'}
                    onChange={(e) => {
                      setLinkType('none');
                      setFormData({ ...formData, link: '' });
                    }}
                    className="w-4 h-4 text-brand-500"
                  />
                  <span className="text-theme-sm text-gray-700 dark:text-gray-300">No Link</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="linkType"
                    value="route"
                    checked={linkType === 'route'}
                    onChange={(e) => setLinkType('route')}
                    className="w-4 h-4 text-brand-500"
                  />
                  <span className="text-theme-sm text-gray-700 dark:text-gray-300">Select Route</span>
                </label>

                {linkType === 'route' && (
                  <div className="ml-6 space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                      {routes.map((route) => (
                        <label key={route.value} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="selectedRoute"
                            value={route.value}
                            checked={formData.link === route.value}
                            onChange={(e) => {
                              setFormData({ ...formData, link: e.target.value });
                              // Reset menu type if switching away from menu (though logic handles construction on submit)
                            }}
                            className="w-4 h-4 text-brand-500"
                          />
                          <span className="text-theme-sm text-gray-700 dark:text-gray-300">{route.label}</span>
                        </label>
                      ))}
                    </div>

                    {/* Sub-options for Menu route */}
                    {formData.link === '/menu' && (
                      <div className="bg-gray-50 dark:bg-gray-900 p-3 rounded-lg border border-gray-200 dark:border-gray-700">
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 block">Menu Tab Target</span>
                        <div className="flex flex-wrap gap-4">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="menuType"
                              checked={menuType === 'default'}
                              onChange={() => setMenuType('default')}
                              className="w-3 h-3 text-brand-500"
                            />
                            <span className="text-sm text-gray-600 dark:text-gray-400">Default</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="menuType"
                              checked={menuType === 'food'}
                              onChange={() => setMenuType('food')}
                              className="w-3 h-3 text-brand-500"
                            />
                            <span className="text-sm text-gray-600 dark:text-gray-400">Food</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="menuType"
                              checked={menuType === 'drink'}
                              onChange={() => setMenuType('drink')}
                              className="w-3 h-3 text-brand-500"
                            />
                            <span className="text-sm text-gray-600 dark:text-gray-400">Drinks</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="menuType"
                              checked={menuType === 'happy-hour'}
                              onChange={() => setMenuType('happy-hour')}
                              className="w-3 h-3 text-brand-500"
                            />
                            <span className="text-sm text-gray-600 dark:text-gray-400">Happy Hours</span>
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="linkType"
                    value="custom"
                    checked={linkType === 'custom'}
                    onChange={(e) => setLinkType('custom')}
                    className="w-4 h-4 text-brand-500"
                  />
                  <span className="text-theme-sm text-gray-700 dark:text-gray-300">Custom URL</span>
                </label>

                {linkType === 'custom' && (
                  <div className="ml-6">
                    <Input
                      type="text"
                      value={customLink}
                      onChange={(e) => setCustomLink(e.target.value)}
                      placeholder="e.g., https://example.com or /custom-path"
                    />
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Enter a full URL or custom path
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-2">
              <Label htmlFor="image">Image (Square Recommended) *</Label>
              <Input
                id="image"
                type="file"
                accept="image/*"
                error={Boolean(fieldErrors.image)}
                hint={fieldErrors.image}
                onChange={(e) => {
                  setImageFile(e.target.files?.[0] || null);
                  if (fieldErrors.image) setFieldErrors((prev) => ({ ...prev, image: "" }));
                }}
                required
              />
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                📐 Recommended: Square aspect ratio (1:1) for best display (e.g., 800x800px)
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
            {loading ? "Creating..." : "Create Feature"}
          </Button>
        </div>
      </form>
    </div>
  );
}

