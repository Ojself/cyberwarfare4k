"use client";

import { useState } from "react";
import { createCharacterAction } from "@/app/(game)/actions/characters";
import { ActionForm } from "@/components/ui/ActionButton";
import { Field, Input, Select } from "@/components/ui/Field";
import { avatarGlyph } from "@/game/avatar";
import styles from "./CreateForm.module.css";

export function CreateForm({ cities }: { cities: string[] }) {
  const [name, setName] = useState("");
  const { initials, hue } = avatarGlyph(name);
  return (
    <ActionForm action={createCharacterAction} submit="Jack in">
      <div className={styles.row}>
        <div
          className={styles.glyph}
          aria-hidden
          style={{ color: `hsl(${hue} 100% 62%)`, borderColor: `hsl(${hue} 60% 30%)` }}
        >
          {initials}
        </div>
        <Field label="hacker name" hint="3-16 characters: letters, numbers, _ or -">
          <Input
            name="name"
            required
            minLength={3}
            maxLength={16}
            autoCapitalize="off"
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
      </div>
      <Field label="home city">
        <Select name="cityName" defaultValue={cities[0]}>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
      </Field>
    </ActionForm>
  );
}
