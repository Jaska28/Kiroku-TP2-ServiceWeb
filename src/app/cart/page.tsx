import {SignInButton} from "@clerk/nextjs";
import {auth} from "@clerk/nextjs/server";
import Link from "next/link";
import {connection} from "next/server";
import {Suspense} from "react";
import {EditionType} from "@/generated/prisma/enums";
import {removeFromCart} from "@/src/actions/cart.actions";
import {startCheckout} from "@/src/actions/payment.actions";
import {getCartProductIds} from "@/src/lib/cart";
import {getAnimeSeasonNumber} from "@/src/lib/media-purchase-options";
import prisma from "@/src/lib/prisma";

const priceFormatter = new Intl.NumberFormat("fr-CA", {
    style: "currency",
    currency: "CAD",
});

export default function CartPage() {
    return (
        <section className="mx-auto max-w-2xl px-6 py-10">
            <h1 className="mb-6 text-3xl font-bold">Panier</h1>
            <Suspense fallback={<p>Chargement du panier…</p>}>
                <CartForm />
            </Suspense>
        </section>
    );
}

async function CartForm() {
    await connection();
    const [{userId}, productIds] = await Promise.all([auth(), getCartProductIds()]);
    if (productIds.length === 0) {
        return <EmptyCart />;
    }

    const products = await prisma.product.findMany({
        where: {productId: {in: productIds}},
        orderBy: [{name: "asc"}, {productId: "asc"}],
        select: {
            productId: true,
            name: true,
            priceCents: true,
            editionType: true,
            media: {select: {anilistId: true}},
        },
    });

    if (products.length === 0) {
        return <EmptyCart />;
    }

    const subtotalCents = products.reduce((total, product) => total + product.priceCents, 0);

    return (
        <div className="space-y-6">
            <ul className="divide-y divide-base-300">
                {products.map((product) => (
                    <li className="flex items-center gap-3 py-3" key={product.productId}>
                        <div className="flex-1">
                            <span>{product.name}</span>
                            {product.editionType === EditionType.ANIME_EPISODE && (
                                <Suspense fallback={null}>
                                    <SeasonLabel anilistId={product.media.anilistId} />
                                </Suspense>
                            )}
                        </div>
                        <span>{priceFormatter.format(product.priceCents / 100)}</span>
                        <form action={removeFromCart}>
                            <input type="hidden" name="productId" value={product.productId} />
                            <button type="submit" className="btn btn-ghost btn-sm" aria-label={`Retirer ${product.name}`}>
                                Retirer
                            </button>
                        </form>
                    </li>
                ))}
            </ul>
            <p className="font-semibold">Sous-total avant taxes : {priceFormatter.format(subtotalCents / 100)}</p>
            <div className="flex flex-wrap gap-3">
                <Link href="/catalog" className="btn btn-ghost">Continuer dans le catalogue</Link>
                {userId ? (
                    <form action={startCheckout}>
                        {products.map(({productId}) => (
                            <input key={productId} type="hidden" name="productId" value={productId} />
                        ))}
                        <button type="submit" className="btn btn-primary">Payer</button>
                    </form>
                ) : (
                    <SignInButton mode="modal">
                        <button type="button" className="btn btn-primary">Se connecter pour payer</button>
                    </SignInButton>
                )}
            </div>
        </div>
    );
}

async function SeasonLabel({anilistId}: {anilistId: number}) {
    const season = await getAnimeSeasonNumber(anilistId);
    return season === null ? null : <p className="text-sm opacity-70">Saison {season}</p>;
}

function EmptyCart() {
    return (
        <div className="space-y-4">
            <p>Ton panier est vide.</p>
            <Link href="/catalog" className="btn btn-primary">Parcourir le catalogue</Link>
        </div>
    );
}
