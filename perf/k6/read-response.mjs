function parseOkResponse(response) {
  if (response.status !== 200) return undefined;
  try {
    return JSON.parse(response.body);
  } catch {
    return undefined;
  }
}

function isVillageView(value) {
  return (
    value &&
    Object.keys(value).length === 2 &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.displayName === 'string' &&
    value.displayName.length > 0
  );
}

export function matchesVillageList(
  response,
  { villageId, villageDisplayName },
) {
  const body = parseOkResponse(response);
  if (
    !body ||
    Object.keys(body).length !== 2 ||
    !Array.isArray(body.items) ||
    !body.items.every(isVillageView) ||
    !body.page ||
    Object.keys(body.page).length !== 2 ||
    body.page.nextCursor !== null ||
    body.page.hasMore !== false
  ) {
    return false;
  }
  const matches = body.items.filter((item) => item.id === villageId);
  return matches.length === 1 && matches[0].displayName === villageDisplayName;
}

export function matchesVillageDetail(
  response,
  { villageId, villageDisplayName },
) {
  const village = parseOkResponse(response);
  return Boolean(
    isVillageView(village) &&
    village.id === villageId &&
    village.displayName === villageDisplayName,
  );
}
