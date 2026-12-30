/** Web preview: opens the browser file picker and returns an object URL. */
export function pickImage() {
  return new Promise<string | undefined>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    input.onchange = () => {
      const file = input.files?.[0];
      resolve(file && file.size <= 8 * 1024 * 1024 ? URL.createObjectURL(file) : undefined);
    };
    input.addEventListener("cancel", () => resolve(undefined));
    input.click();
  });
}
