import type { Product } from '@by/shared';
import { setBoxes, useCart } from '../cart.ts';
import { PouchCard } from './PouchCard.tsx';
import styles from './Products.module.css';

export function Products({ products }: { products: Product[] }) {
  const cart = useCart();
  const names = Object.fromEntries(products.map((p) => [p.flavour, p.name]));
  return (
    <ul className={styles['cards']}>
      {products.map((product) => (
        <li key={product.id}>
          <PouchCard
            product={product}
            names={names}
            quantity={cart[product.id] ?? 0}
            onQuantity={(n) => setBoxes(product.id, n)}
          />
        </li>
      ))}
    </ul>
  );
}
