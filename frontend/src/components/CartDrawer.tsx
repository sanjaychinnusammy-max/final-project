import { ShoppingBag, Trash2, X } from "lucide-react";
import { CartItem } from "../types";
import { mediaUrl } from "../api/client";

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: number, qty: number) => void;
  onRemove: (productId: number) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.product.price) * item.quantity,
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <div className="flex items-center gap-2 text-maroon">
            <ShoppingBag className="h-5 w-5" />
            <h2 className="font-serif text-lg font-semibold">Your Boutique Cart</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <p className="py-12 text-center text-sm text-stone-500">
              Your cart is empty. Add sarees, chudidhars, nighties, or blouse designs!
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.product.id}
                className="flex gap-3 rounded-xl border border-stone-200 p-3 bg-ivory/50"
              >
                <img
                  src={mediaUrl(item.product.images[0]?.image_url) || "https://placehold.co/120x120?text=Boutique"}
                  alt={item.product.name}
                  className="h-20 w-20 rounded-lg object-cover border border-stone-200"
                />
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-sm text-charcoal truncate">{item.product.name}</h3>
                  <p className="text-xs text-maroon font-semibold mt-0.5">
                    ₹{Number(item.product.price).toFixed(2)}
                  </p>
                  {item.customization_notes && (
                    <p className="text-xs text-stone-500 mt-1 line-clamp-2">
                      Note: {item.customization_notes}
                    </p>
                  )}
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      onClick={() => onUpdateQty(item.product.id, Math.max(1, item.quantity - 1))}
                      className="h-6 w-6 rounded border border-stone-300 text-xs font-bold hover:bg-stone-100"
                    >
                      -
                    </button>
                    <span className="text-xs font-medium w-5 text-center">{item.quantity}</span>
                    <button
                      onClick={() => onUpdateQty(item.product.id, item.quantity + 1)}
                      className="h-6 w-6 rounded border border-stone-300 text-xs font-bold hover:bg-stone-100"
                    >
                      +
                    </button>
                    <button
                      onClick={() => onRemove(item.product.id)}
                      className="ml-auto text-stone-400 hover:text-red-600"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-stone-200 p-5 bg-ivory">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-stone-600">Estimated Subtotal</span>
            <span className="text-lg font-bold text-maroon">₹{subtotal.toFixed(2)}</span>
          </div>
          <button
            disabled={items.length === 0}
            onClick={() => {
              onClose();
              onProceedToCheckout();
            }}
            className="w-full rounded-xl bg-maroon py-3 text-sm font-semibold text-white shadow hover:bg-maroon-dark disabled:opacity-50"
          >
            Proceed to Contact & Order Submission
          </button>
        </div>
      </div>
    </div>
  );
}
