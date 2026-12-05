import { useEffect, useState, type KeyboardEvent } from 'react';

/**
 * 색 구분 도움: 색으로만 나뉘는 것(보석·카드·타일 색)에 색 이름 첫 글자를 함께 표시.
 * 모든 게임이 한 설정을 공유하고 이 기기에만 저장 (localStorage 'bg:cb' → <html data-cb="on">).
 * 게임은 색 요소에 data-cbl="파" 처럼 글자만 달면 되고, 보이는 방식은 공용 CSS(base.css)가 맡는다.
 */
const KEY = 'bg:cb';
const listeners = new Set<(on: boolean) => void>();

export function getColorAssist(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
export function applyColorAssist(on = getColorAssist()) {
  if (typeof document === 'undefined') return;
  if (on) document.documentElement.setAttribute('data-cb', 'on');
  else document.documentElement.removeAttribute('data-cb');
}
export function setColorAssist(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    /* 저장 못 해도 이번 화면에는 적용 */
  }
  applyColorAssist(on);
  listeners.forEach((f) => f(on));
}
export function useColorAssist(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(getColorAssist);
  useEffect(() => {
    listeners.add(setOn);
    return () => void listeners.delete(setOn);
  }, []);
  return [on, setColorAssist];
}

/** 진동(햅틱): 내 차례·경고·승리 때 짧게. 기본 켬, 지원하는 기기만 (localStorage 'bg:haptic' = '0' 이면 끔) */
const HKEY = 'bg:haptic';
export function getHaptics(): boolean {
  try {
    return localStorage.getItem(HKEY) !== '0';
  } catch {
    return true;
  }
}
export function setHaptics(on: boolean) {
  try {
    if (on) localStorage.removeItem(HKEY);
    else localStorage.setItem(HKEY, '0');
  } catch {
    /* ignore */
  }
}
export function haptic(pattern: number | number[]) {
  if (typeof navigator === 'undefined' || !navigator.vibrate || !getHaptics()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}

/**
 * 눌러지는 상자: 자식에 버튼이 있어 <button>으로 감쌀 수 없는 영역(깃발 칸·자리 매트·묶음)에 클릭을 달 때.
 * 키보드(Enter·Space)와 화면 읽기(role=button)도 같이 붙인다. 누를 수 없을 때(handler 없음)는 아무것도 붙이지 않음.
 *   <div {...pressable(canFlip ? () => flip(s) : undefined, '이 자리 원판 뒤집기')}>
 */
export function pressable(handler: (() => void) | undefined | null | false, label?: string) {
  if (!handler) return {};
  return {
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': label,
    onClick: handler,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target !== e.currentTarget) return; // 안쪽 버튼의 키 입력은 그 버튼 몫
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handler();
      }
    },
  };
}

/** 마우스·펜처럼 정밀한 포인터(데스크톱)인지 — 자동 초점은 여기서만 (휴대폰은 키보드가 튀어나와 판을 가림) */
export const finePointer = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches;
