export default function Logo({ back = false }) {
  return <a className="logo" href={back ? '/' : '#top'}>{back && <span aria-hidden="true">←</span>}Wren</a>
}
