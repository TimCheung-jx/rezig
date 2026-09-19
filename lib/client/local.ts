"use client";

/**
 * 浏览器本地状态(只在客户端使用)
 *
 * 用 useSyncExternalStore 读写 localStorage:服务端渲染时给空值,
 * 客户端接管后再读真实值,避免水合不一致,也不需要在 effect 里改状态。
 */
import { useCallback, useMemo, useSyncExternalStore } from "react";

export const STORAGE_KEYS = {
  anonKey: "prm.anonKey",
  conversation: "prm.conversation",
  childAgeYears: "prm.childAgeYears",
  consent: "prm.consent",
} as const;

/** 当前需要同意的协议版本;变更后会重新征求同意 */
export const CONSENT_VERSION = "v0.1";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function emit() {
  listeners.forEach((listener) => listener());
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
    emit();
  } catch {
    // 隐私模式等场景下写入失败:静默跳过,不影响正常使用
  }
}

/** 删除本地状态(注销账号、清空记录时用) */
export function removeStored(...keys: string[]) {
  try {
    keys.forEach((key) => window.localStorage.removeItem(key));
    emit();
  } catch {
    // 读不到 localStorage 时当作没有可清的内容
  }
}

/** 字符串型本地状态 */
export function useStoredString(
  key: string,
  fallback: string,
): [string, (value: string) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key) ?? fallback,
    () => fallback,
  );
  const setValue = useCallback((next: string) => write(key, next), [key]);
  return [value, setValue];
}

/** JSON 型本地状态(数组、对象) */
export function useStoredJson<T>(
  key: string,
  fallback: T,
): [T, (value: T) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const value = useMemo(() => {
    if (raw === null) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }, [raw, fallback]);
  const setValue = useCallback(
    (next: T) => write(key, JSON.stringify(next)),
    [key],
  );
  return [value, setValue];
}

export function createAnonKey(): string {
  return `anon-${crypto.randomUUID()}`;
}
