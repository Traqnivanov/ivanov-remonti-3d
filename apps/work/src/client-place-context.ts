import { getSceneObjectById, isSceneObjectId, type ClientInfo, type EntityId, type ProjectState } from "./domain";
import { calculateDynamicOfferLine, calculateEntityOfferBreakdown, type EntityOfferBreakdown, type QuantityUnit } from "./calculation";
import { getLinkedServiceAssignments, type OfferInteractionState } from "./smart-offer-interaction";
import { getRadiatorLabel, isRadiatorObject } from "./radiator-authoring";

export type ClientPlaceContext = {
  entityId: EntityId;
  label: string;
  lines: { assignmentId: string; label: string; breakdown: EntityOfferBreakdown; info?: ClientInfo }[];
};

// Read-only projection. Local amounts are explanatory shares, never a new quote.
export function getClientPlaceContext(project: ProjectState, entityId: EntityId): ClientPlaceContext | null {
  const surface = project.room.surfaces.find((item) => item.id === entityId);
  const object = isSceneObjectId(entityId) ? getSceneObjectById(project, entityId) : undefined;
  if (!surface && !object) return null;
  const label = surface?.label ?? (object && isRadiatorObject(object) ? getRadiatorLabel(project, object.id) : object!.id);
  const lines = getLinkedServiceAssignments(project, entityId).flatMap((assignment) => {
    const offerLine = calculateDynamicOfferLine(project, assignment.id);
    if (!offerLine) return [];
    const breakdown = calculateEntityOfferBreakdown(project, assignment.id, entityId);
    return breakdown ? [{ assignmentId: assignment.id, label: assignment.label, breakdown, info: offerLine.clientInfo }] : [];
  });
  return { entityId, label, lines };
}

type ContextActions = {
  formatNumber: (value: number) => string;
  formatMoney: (value: number) => string;
  formatUnit: (unit: QuantityUnit) => string;
  onSelectService: (id: string) => void;
  onExit: () => void;
};

export function renderClientPlaceContext(host: HTMLElement, context: ClientPlaceContext, interaction: OfferInteractionState, actions: ContextActions): void {
  host.replaceChildren();
  host.dataset.entityId = context.entityId;
  const eyebrow = document.createElement("p");
  eyebrow.className = "place-eyebrow";
  eyebrow.textContent = "За избраното място";
  const title = document.createElement("h3");
  title.id = "clientPlaceTitle";
  title.textContent = context.label;
  host.setAttribute("aria-labelledby", title.id);
  host.append(eyebrow, title);

  if (!context.lines.length) {
    const empty = document.createElement("p");
    empty.dataset.placeEmpty = "";
    empty.textContent = "Няма включени услуги за това място.";
    host.append(empty);
  }

  for (const line of context.lines) {
    const selected = interaction.selectedServiceId === line.assignmentId;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "place-service";
    button.dataset.placeServiceId = line.assignmentId;
    button.setAttribute("aria-pressed", String(selected));
    const name = document.createElement("strong");
    name.textContent = `${line.label} · ⓘ`;
    button.append(name);
    const metrics = document.createElement("span");
    metrics.className = "place-service-metrics";
    const { quantity, unitPriceEur, totalEur } = line.breakdown;
    const unit = actions.formatUnit(quantity.unit);
    button.setAttribute("aria-label", `${line.label}, ${context.label}: ${actions.formatNumber(quantity.value)} ${unit}, единична цена ${unitPriceEur === null ? "не е въведена" : `${actions.formatMoney(unitPriceEur)} евро за ${unit}`}, за това място ${totalEur === null ? "цена не е въведена" : `${actions.formatMoney(totalEur)} евро`}. Информация за услугата.`);
    for (const [label, value] of [
      ["Количество", `${actions.formatNumber(quantity.value)} ${unit}`],
      ["Ед. цена", unitPriceEur === null ? "Цена не е въведена" : `${actions.formatMoney(unitPriceEur)} €/${unit}`],
      ["За това място", totalEur === null ? "Цена не е въведена" : `${actions.formatMoney(totalEur)} €`],
    ] as const) {
      const metric = document.createElement("span");
      const caption = document.createElement("span");
      caption.textContent = label;
      const content = document.createElement("b");
      content.textContent = value;
      metric.append(caption, content);
      metrics.append(metric);
    }
    button.append(metrics);
    button.addEventListener("click", () => actions.onSelectService(line.assignmentId));
    host.append(button);

    if (selected && line.info) {
      const info = document.createElement("div");
      info.className = "place-info";
      info.dataset.placeInfo = line.assignmentId;
      for (const [label, text] of [["Какво е", line.info.what], ["Защо се прави", line.info.why], ["Какво получавате", line.info.result], ["Какво включва услугата", line.info.includes]] as const) {
        const heading = document.createElement("b");
        heading.textContent = label;
        const paragraph = document.createElement("p");
        paragraph.textContent = text;
        info.append(heading, paragraph);
      }
      host.append(info);
    }
  }
  const hint = document.createElement("p");
  hint.className = "place-scope-note";
  hint.textContent = context.lines.length
    ? "Показаните количества и суми са само за това място. Цялата оферта е отделно по-долу."
    : "Офертата за останалите места е показана по-долу.";
  const exit = document.createElement("button");
  exit.type = "button";
  exit.className = "place-exit";
  exit.dataset.placeExit = "";
  exit.textContent = "Към цялата оферта";
  exit.addEventListener("click", actions.onExit);
  host.append(hint, exit);
}
