/** Shows the number of frames drawn each second in the corner of the page. Only used for speed tests. */
export function showFrameRate(): void {
  const label = document.createElement("output");
  label.className = "frame-rate";
  document.body.append(label);
  let framesDrawn = 0;
  let countingSince = performance.now();

  function countFrame(currentTime: number): void {
    framesDrawn++;
    const secondsCounted = (currentTime - countingSince) / 1000;
    if (secondsCounted >= 1) {
      label.textContent = `${Math.round(framesDrawn / secondsCounted)} frames a second`;
      framesDrawn = 0;
      countingSince = currentTime;
    }
    requestAnimationFrame(countFrame);
  }
  requestAnimationFrame(countFrame);
}
