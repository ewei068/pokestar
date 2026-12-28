const invite = "https://discord.gg/ygVPUXeJXZ";
const mark = new URL("./discord.svg", import.meta.url).href;
const label = "Join our Discord";

export function DiscordLink({ iconOnly = false }: { iconOnly?: boolean }) {
  return <a className={iconOnly ? "icon-button" : "ui-button"} href={invite}
    target="_blank" rel="noopener noreferrer" aria-label={iconOnly ? label : undefined}
    title={iconOnly ? label : undefined}>
    <img src={mark} width="22" alt="" />
    {!iconOnly && <><span>{label}</span><span aria-hidden="true">↗</span></>}
  </a>;
}
