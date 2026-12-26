import { sortNewestFirst, type Doodle } from "./doodle-list";

const list = document.querySelector<HTMLUListElement>("#doodle-list")!;
const message = document.querySelector<HTMLParagraphElement>("#list-message")!;

function createListItem(doodle: Doodle): HTMLLIElement {
  const link = document.createElement("a");
  link.href = `/${doodle.folder}/`;
  link.textContent = doodle.title;

  const date = document.createElement("time");
  date.dateTime = doodle.madeOn;
  date.textContent = new Date(doodle.madeOn).toLocaleDateString("en-IE", {
    dateStyle: "long",
    timeZone: "UTC",
  });

  const item = document.createElement("li");
  item.append(link, date);
  return item;
}

async function showDoodles(): Promise<void> {
  const response = await fetch("/doodles.json");
  if (!response.ok) {
    throw new Error(`doodles.json answered with status ${response.status}`);
  }

  const doodles: Doodle[] = await response.json();
  if (doodles.length === 0) {
    message.textContent = "The first doodle is on its way.";
  }
  list.append(...sortNewestFirst(doodles).map(createListItem));
}

showDoodles().catch((error: unknown) => {
  console.error(error);
  message.textContent = "The list of doodles didn't load. Try refreshing the page.";
});
