import "server-only";
import {cookies} from "next/headers";

const CART_COOKIE_PREFIX = "kiroku-cart-";
const PRODUCT_ID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getCartProductIds() {
    const store = await cookies();
    return store.getAll()
        .filter(({name, value}) => name.startsWith(CART_COOKIE_PREFIX) && value === "1")
        .map(({name}) => name.slice(CART_COOKIE_PREFIX.length))
        .filter((id) => PRODUCT_ID_PATTERN.test(id));
}

export async function setCartProduct(productId: string, included: boolean) {
    if (!PRODUCT_ID_PATTERN.test(productId)) {
        throw new Error("L’identifiant du produit est invalide.");
    }

    const store = await cookies();
    const name = CART_COOKIE_PREFIX + productId;

    // Store each item separately so updates to different products do not overwrite each other.
    store.set(name, included ? "1" : "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: included ? 60 * 60 * 24 * 30 : 0,
    });
}
