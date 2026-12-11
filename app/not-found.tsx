import { NotFoundMessage } from "@/components/StatusMessage";
import styles from "./page.module.css";

export default function NotFound() {
  return (
    <main className={styles.main}>
      <NotFoundMessage />
    </main>
  );
}
