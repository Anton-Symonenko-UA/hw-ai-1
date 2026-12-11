import { Suspense } from "react";
import PokemonCatalog from "@/components/PokemonCatalog";
import { LoadingIndicator } from "@/components/StatusMessage";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Pokémon Catalog</h1>
      <Suspense fallback={<LoadingIndicator />}>
        <PokemonCatalog />
      </Suspense>
    </main>
  );
}
