import Image from "next/image";
import App from "./app";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full justify-start py-32 px-16 bg-white dark:bg-black sm:items-start">
        <App />
      </main>
    </div>
  );
}
