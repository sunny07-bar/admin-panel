"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import BackButton from "@/components/common/BackButton";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import TextArea from "@/components/form/input/TextArea";
import { revalidateWebsitePath } from "@/lib/utils/menuSlug";

export default function EditCategoryPage() {
  const router = useRouter();
  const params = useParams();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    description: "",
    display_order: 100,
    is_active: true,
    category_type: "food" as "food" | "drink" | "happy-hour",
  });

  useEffect(() => {
    fetchCategory();
  }, [params.id]);

  const fetchCategory = async () => {
    const { data, error } = await supabase
      .from("menu_categories")
      .select("*")
      .eq("id", params.id)
      .single();

    if (data) {
      setFormData({
        name: data.name || "",
        slug: data.slug || "",
        description: data.description || "",
        display_order: data.display_order || 100,
        is_active: data.is_active ?? true,
        category_type: (data.category_type || "food") as "food" | "drink" | "happy-hour",
      });
    }
    setFetching(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase
        .from("menu_categories")
        .update(formData)
        .eq("id", params.id);

      if (error) throw error;

      revalidateWebsitePath("/menu");
      router.push("/admin/menu/categories");
    } catch (error: any) {
      if (error?.code === "23514" || error?.message?.includes("menu_categories_category_type_check")) {
        alert(
          "Database check constraint needs to be updated to allow 'happy-hour' category type. Please run supabase/migrations/20261206000000_add_happy_hour_category_type.sql in Supabase SQL Editor."
        );
      } else {
        alert(error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="space-y-6">
        <BackButton />
        <div className="text-center py-12">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackButton />

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-dark">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={formData.name}
                required
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="slug">Slug *</Label>
              <Input
                id="slug"
                value={formData.slug}
                required
                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
              />
            </div>

            <div className="md:col-span-2">
              <Label htmlFor="description">Description</Label>
              <TextArea
                id="description"
                value={formData.description}
                onChange={(value) => setFormData({ ...formData, description: value })}
                rows={4}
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
              <Label htmlFor="category_type">Category Type *</Label>
              <select
                id="category_type"
                value={formData.category_type}
                onChange={(e) =>
                  setFormData({ ...formData, category_type: e.target.value as "food" | "drink" | "happy-hour" })
                }
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-theme-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="food">Food</option>
                <option value="drink">Drink</option>
                <option value="happy-hour">Happy Hours</option>
              </select>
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
            {loading ? "Updating..." : "Update Category"}
          </Button>
        </div>
      </form>
    </div>
  );
}

