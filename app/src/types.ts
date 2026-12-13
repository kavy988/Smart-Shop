export const categories = ['All products', 'Watches', 'Audio', 'Home', 'Tech', 'Accessories', 'Fashion', 'Beauty', 'Sports', 'Groceries', 'Appliances', 'Music', 'Toys', 'Pets', 'Outdoor'] as const;
export type Category = typeof categories[number];
export type Product = {
  id: string;
  name: string;
  category: Exclude<Category, 'All products'>;
  image: string;
  description: string;
  subtitle: string;
  color: string;
  material: string;
  details: string[];
};
export type RankedProduct = { product: Product; score: number; relevance?: string };
export type SearchMode = 'keyword' | 'neural';
