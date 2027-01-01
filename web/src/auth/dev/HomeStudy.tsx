import { useRef } from "react";
import { HomePage } from "../home/HomePage";
import "./home-preview.css";

export function HomeStudy() {
  const signIn = useRef<HTMLDialogElement>(null);
  return <>
    <HomePage onSignIn={() => signIn.current?.showModal()} />
    <dialog className="ui-panel home-preview-dialog" ref={signIn} onClick={e => { if (e.target === e.currentTarget) signIn.current?.close(); }}>
      <form method="dialog">
        <h2>Sign in with Discord</h2>
        <p>This preview stops here. In the game, Discord would open to sign you in.</p>
        <button className="ui-button">Back to Pokestar</button>
      </form>
    </dialog>
  </>;
}
