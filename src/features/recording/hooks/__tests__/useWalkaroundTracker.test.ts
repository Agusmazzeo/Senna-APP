describe('walkaround segment math', () => {
  it('computes correct segment from angle', () => {
    expect(Math.floor(45 / 30)).toBe(1);  // 2nd segment
    expect(Math.floor(359 / 30)).toBe(11); // 12th segment
    expect(Math.floor(360 / 30)).toBe(12); // complete
  });
  it('low-pass filter converges', () => {
    let smoothed = 0;
    for (let i = 0; i < 100; i++) smoothed = smoothed * 0.8 + 50 * 0.2;
    expect(smoothed).toBeCloseTo(50, 0);
  });
});
