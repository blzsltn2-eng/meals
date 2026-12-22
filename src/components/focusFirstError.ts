/** After a failed save, jumps to the first field that needs attention. */
export function focusFirstError(form: HTMLFormElement) {
  // Wait until React has marked the fields.
  requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
}
