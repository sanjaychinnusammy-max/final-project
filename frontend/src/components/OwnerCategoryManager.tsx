import { FormEvent, useEffect, useState } from "react";
import { Edit2, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { apiFetch, mediaUrl } from "../api/client";
import { Product } from "../types";
import { compressImage } from "../utils/imageCompress";

interface OwnerCategoryManagerProps {
  categorySlug: string;
  categoryTitle: string;
  allowCustomizable?: boolean;
}

export function OwnerCategoryManager({
  categorySlug,
  categoryTitle,
  allowCustomizable = false,
}: OwnerCategoryManagerProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [customizable, setCustomizable] = useState(allowCustomizable);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<Product[]>(
        `/owner/products?category_slug=${encodeURIComponent(categorySlug)}`,
        {},
        true
      );
      setProducts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    resetForm();
    loadProducts();
  }, [categorySlug]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setPrice("");
    setIsPublished(true);
    setCustomizable(allowCustomizable);
    setImageFile(null);
    setError("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!editingId && !imageFile) {
      setError("Please select a product image.");
      return;
    }

    setSaving(true);
    try {
      const form = new FormData();
      if (!editingId) form.append("category_slug", categorySlug);
      form.append("name", name);
      form.append("description", description);
      form.append("price", price);
      form.append("is_published", String(isPublished));
      form.append("customizable", String(customizable));

      if (imageFile) {
        const compressed = await compressImage(imageFile);
        form.append("image", compressed);
      }

      if (editingId) {
        await apiFetch<Product>(
          `/owner/products/${editingId}`,
          { method: "PUT", body: form },
          true
        );
      } else {
        await apiFetch<Product>(
          "/owner/products",
          { method: "POST", body: form },
          true
        );
      }
      resetForm();
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setDescription(p.description || "");
    setPrice(String(p.price));
    setIsPublished(p.is_published);
    setCustomizable(p.customizable);
    setImageFile(null);
  };

  const togglePublish = async (p: Product) => {
    const form = new FormData();
    form.append("is_published", String(!p.is_published));
    await apiFetch(`/owner/products/${p.id}`, { method: "PUT", body: form }, true);
    await loadProducts();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this product permanently?")) return;
    await apiFetch(`/owner/products/${id}`, { method: "DELETE" }, true);
    await loadProducts();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="font-serif text-xl font-bold text-maroon mb-4">
          {editingId ? `Edit ${categoryTitle} Item` : `Add New ${categoryTitle}`}
        </h2>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Product / Design Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Price (INR) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Product Image {editingId ? "(optional to replace)" : "*"}
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="w-full text-xs"
            />
          </div>
          <div className="flex items-center gap-5 pt-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="accent-maroon"
              />
              Publish on Customer Website
            </label>
            {allowCustomizable && (
              <label className="inline-flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={customizable}
                  onChange={(e) => setCustomizable(e.target.checked)}
                  className="accent-maroon"
                />
                Customizable
              </label>
            )}
          </div>

          {error && <p className="sm:col-span-2 text-xs text-red-600">{error}</p>}

          <div className="sm:col-span-2 flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-maroon px-5 py-2.5 text-sm font-semibold text-white hover:bg-maroon-dark"
            >
              <Plus className="h-4 w-4" />
              {saving ? "Saving..." : editingId ? "Update Item" : `Add to ${categoryTitle}`}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-stone-300 px-4 py-2.5 text-sm"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Product List */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h3 className="font-serif text-lg font-semibold text-charcoal mb-4">
          {categoryTitle} Inventory ({products.length})
        </h3>
        {loading ? (
          <p className="text-sm text-stone-500">Loading...</p>
        ) : products.length === 0 ? (
          <p className="text-sm text-stone-500">No items uploaded in {categoryTitle} yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <div key={p.id} className="rounded-xl border border-stone-200 overflow-hidden bg-ivory/40">
                <img
                  src={mediaUrl(p.images[0]?.image_url) || "https://placehold.co/400x300"}
                  alt={p.name}
                  className="h-40 w-full object-cover"
                />
                <div className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-semibold text-sm text-charcoal">{p.name}</h4>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        p.is_published
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-stone-200 text-stone-600"
                      }`}
                    >
                      {p.is_published ? "Published" : "Hidden"}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-maroon">₹{Number(p.price).toFixed(2)}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => startEdit(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 text-xs hover:bg-stone-100"
                    >
                      <Edit2 className="h-3 w-3" /> Edit
                    </button>
                    <button
                      onClick={() => togglePublish(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 text-xs hover:bg-stone-100"
                    >
                      {p.is_published ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      {p.is_published ? "Unpublish" : "Publish"}
                    </button>
                    <button
                      onClick={() => handleDelete(p.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
