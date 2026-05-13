/**
 * Hidden honeypot field for bot prevention.
 * Must be placed inside forms but hidden from real users.
 * Bots that auto-fill all fields will populate this and get blocked.
 */
export function HoneypotField() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        left: "-9999px",
        width: "1px",
        height: "1px",
        overflow: "hidden",
      }}
    >
      {/* Do not fill this field */}
      <label htmlFor="_honey">Leave empty</label>
      <input
        id="_honey"
        name="_honey"
        type="text"
        tabIndex={-1}
        autoComplete="off"
      />
    </div>
  )
}
