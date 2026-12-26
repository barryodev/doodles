/**
 * The header shared by every doodle. A page adds it by including this file as a
 * module script. It goes at the top of the body.
 */
import { fetchDoodles, findNeighbours, type Doodle } from "../doodle-list";
import "./header.css";

function createIndexLink(currentName: string): HTMLAnchorElement {
  const link = document.createElement("a");
  link.className = "index-link";
  link.href = "/";
  link.textContent = currentName;
  link.title = "See all the doodles";
  return link;
}

function createArrowLink(arrow: string, className: string, label: string, doodle: Doodle): HTMLAnchorElement {
  const link = document.createElement("a");
  link.className = className;
  link.href = `/${doodle.name}/`;
  link.textContent = arrow;
  link.title = doodle.name;
  link.setAttribute("aria-label", `${label}: ${doodle.name}`);
  return link;
}

async function addArrows(header: HTMLElement, currentName: string): Promise<void> {
  const neighbours = findNeighbours(await fetchDoodles(), currentName);
  if (neighbours === null) {
    return;
  }
  header.prepend(createArrowLink("<<", "previous-link", "Previous doodle", neighbours.previous));
  header.append(createArrowLink(">>", "next-link", "Next doodle", neighbours.next));
}

// The address is /001-ShapeDrift/, so the name is the part after the first slash.
const currentName = location.pathname.split("/")[1]!;

const header = document.createElement("header");
header.className = "doodle-header";
header.append(createIndexLink(currentName));
document.body.prepend(header);

// The doodle still works without its arrows, so a failure is only logged.
addArrows(header, currentName).catch(console.error);
