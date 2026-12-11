let schemaPromise: Promise<void> | null = null;
let lastGlobalSweepAt = 0;

export function getBoostSchemaPromise() {
  return schemaPromise;
}

export function setBoostSchemaPromise(value: Promise<void> | null) {
  schemaPromise = value;
}

export function getLastGlobalSweepAt() {
  return lastGlobalSweepAt;
}

export function setLastGlobalSweepAt(value: number) {
  lastGlobalSweepAt = value;
}
