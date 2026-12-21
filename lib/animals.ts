import type { Animal } from "./types";

/** 按加入顺序分配：小猫、小熊、小兔、小企鹅、小狗、仓鼠（超过 6 人从头循环） */
export const ANIMAL_ORDER: Animal[] = ["cat", "bear", "bunny", "penguin", "dog", "hamster"];

export const ANIMAL_NAME: Record<Animal, string> = {
  cat: "小猫",
  bear: "小熊",
  bunny: "小兔",
  penguin: "小企鹅",
  dog: "小狗",
  hamster: "仓鼠",
};

export function animalForIndex(i: number): Animal {
  return ANIMAL_ORDER[i % ANIMAL_ORDER.length];
}
