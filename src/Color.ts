/* eslint-disable no-param-reassign */
/* eslint-disable default-case */
/* eslint-disable no-multi-assign */
/*
 * Copyright 2026 Evan Smalley.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 */

/* eslint-disable no-mixed-operators */
/* eslint-disable no-bitwise */


export class Color {
  // constructor() {
  // }


  /**
   * A linear interpolator for hexadecimal colors
   * @param {string} a
   * @param {string} b
   * @param {number} amount
   * @example
   * // returns #7F7F7F
   * lerpColor('#000000', '#ffffff', 0.5)
   * @return {string}
   */
  public static lerpColor(a: string, b: string, amount: number): string {
    // Go through hexToRgb so shorthand (#fff) and invalid input are handled
    // consistently; parsing '0x' + the raw string treats '#fff' as 0x0fff.
    const [ar, ag, ab] = Color.hexToRgb(a);
    const [br, bg, bb] = Color.hexToRgb(b);

    // Channels have to stay within 0..255: a value outside that range carries
    // into the neighbouring byte of the packed integer below.
    const t = Math.min(1, Math.max(0, amount));

    const rr = Math.trunc(ar + t * (br - ar));
    const rg = Math.trunc(ag + t * (bg - ag));
    const rb = Math.trunc(ab + t * (bb - ab));

    return `#${((1 << 24) + (rr << 16) + (rg << 8) + rb).toString(16).slice(1)}`;
  }

  /**
   * Get a color that will look readable based on a background color
   */
  public static getTextColor(color: string, backgroundColor: string, debug = false): string {
    // Convert hex colors to RGB
    /*
    let [r1, g1, b1] = Color.hexToRgb(color);
    const [r2, g2, b2] = Color.hexToRgb(backgroundColor);

    const brightnessBg = Color.calculateBrightness(r2, g2, b2);

    const targetBrightness = brightnessBg > 128 ? 50 : 150; // target brightness threshold for contrast

    while (true) {
      const brightnessColor = Color.calculateBrightness(r1, g1, b1);

      if (
        (brightnessBg > 128 && brightnessColor < targetBrightness) ||
        (brightnessBg <= 128 && brightnessColor > targetBrightness)
      ) {
        break;
      }

      if (brightnessBg > 128) {
        r1 = Math.max(0, r1 - 25);
        g1 = Math.max(0, g1 - 25);
        b1 = Math.max(0, b1 - 25);
      } else {
        r1 = Math.min(255, r1 + 25);
        g1 = Math.min(255, g1 + 25);
        b1 = Math.min(255, b1 + 25);
      }

      if ((r1 === 0 && g1 === 0 && b1 === 0) || (r1 === 255 && g1 === 255 && b1 === 255)) {
        break; // avoid infinite loop
      }
    }

    // Convert back to hex
    return Color.rgbToHex(r1, g1, b1);
    */
    let [r, g, b] = Color.hexToRgb(color);
    const [br, bg, bb] = Color.hexToRgb(backgroundColor);
    const contrastTarget = 4.5;

    if (debug) {
      console.log('Color.getContrastRatio([r, g, b], [br, bg, bb])', Color.getContrastRatio([r, g, b], [br, bg, bb]));
    }

    if (Color.getContrastRatio([r, g, b], [br, bg, bb]) >= contrastTarget) {
      return Color.rgbToHex(r, g, b);
    }

    const contrastToBlack = Color.getContrastRatio([0, 0, 0], [br, bg, bb]);
    const contrastToWhite = Color.getContrastRatio([255, 255, 255], [br, bg, bb]);

    const direction: 'lighter' | 'darker' =
      contrastToWhite > contrastToBlack ? 'lighter' : 'darker';


    if (debug) {
      console.log('contrastToBlack', contrastToBlack);
      console.log('contrastToWhite', contrastToWhite);
      console.log('direction', direction);
    }

    const adjust = (c: number, lighter: boolean) => {
      return lighter ? Math.min(255, c + 10) : Math.max(0, c - 10);
    };

    for (let i = 0; i < 25; i++) {
      r = adjust(r, direction === 'lighter');
      g = adjust(g, direction === 'lighter');
      b = adjust(b, direction === 'lighter');

      if (debug) {
        console.log('Color.getContrastRatio([r, g, b], [br, bg, bb]) 2', Color.getContrastRatio([r, g, b], [br, bg, bb]));
      }

      if (Color.getContrastRatio([r, g, b], [br, bg, bb]) >= contrastTarget) {
        break;
      }
    }

    return Color.rgbToHex(r, g, b);
  }

  public static getContrastRatio(rgb1: [number, number, number], rgb2: [number, number, number]): number {
    const luminance = (r: number, g: number, b: number): number => {
      const a = [r, g, b].map((v) => {
        v /= 255;
        return v <= 0.03928
          ? v / 12.92
          : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
    };

    const lum1 = luminance(...rgb1) + 0.05;
    const lum2 = luminance(...rgb2) + 0.05;

    return lum1 > lum2 ? lum1 / lum2 : lum2 / lum1;
  }

  /**
   * The color, tinted toward white on a dark background or shaded toward black on a light one, just
   * far enough to reach `minimumRatio` contrast. 3:1 is the WCAG floor for lines and swatches, 4.5:1
   * for text. A color that already clears it comes back unchanged; one that cannot comes back as
   * white or black.
   */
  public static getLegibleColor(color: string, backgroundColor: string, minimumRatio = 3): string {
    const rgb = this.hexToRgb(color);
    const background = this.hexToRgb(backgroundColor);

    if (this.getContrastRatio(rgb, background) >= minimumRatio) {
      return color;
    }

    const toWhite = this.getContrastRatio(background, [255, 255, 255]) > this.getContrastRatio(background, [0, 0, 0]);
    const target = toWhite ? 255 : 0;
    const mix = (amount: number): [number, number, number] => [
      Math.round(rgb[0] + (target - rgb[0]) * amount),
      Math.round(rgb[1] + (target - rgb[1]) * amount),
      Math.round(rgb[2] + (target - rgb[2]) * amount),
    ];

    if (this.getContrastRatio(mix(1), background) < minimumRatio) {
      return this.rgbToHex(target, target, target);
    }

    // past the background's own lightness, contrast only grows with the mix, so the passing amounts
    // are one range ending at 1 and a binary search finds the least change that reaches the ratio
    let low = 0;
    let high = 1;

    for (let i = 0; i < 12; i++) {
      const middle = (low + high) / 2;

      if (this.getContrastRatio(mix(middle), background) >= minimumRatio) {
        high = middle;
      } else {
        low = middle;
      }
    }

    return this.rgbToHex(...mix(high));
  }

  /**
   * Take a hex (#fff) and an amount and darken the color, return a hex
   * @param {string} hex
   * @param {number} amount
   * @return {string} hex
   */
  // public static darken(hex: string, amount: number = 0.02): string {
  //   const [r, g, b] = this.hexToRgb(hex);
  //   const [h, s, l] = this.rgbToHsl(r, g, b);

  //   const newL = Math.max(0, (l / 100) - amount) * 100;
  //   const [r2, g2, b2] = this.hslToRgb(h, s, newL);

  //   return this.rgbToHex(r2, g2, b2);
  // }

  /**
   * Take a hex (#fff) and an amount and lighten the color, return a hex
   * @param {string} hex
   * @param {number} amount
   * @return {string} hex
   */
  // public static lighten(hex: string, amount: number = 0.02): string {
  //   const [r, g, b] = this.hexToRgb(hex);
  //   const [h, s, l] = this.rgbToHsl(r, g, b);

  //   const newL = Math.min(1, (l / 100) + amount) * 100;
  //   const [r2, g2, b2] = this.hslToRgb(h, s, newL);

  //   return this.rgbToHex(r2, g2, b2);
  // }

  /**
   * Mixes the color with black to create a Shade.
   * Prevents the "muddy/brown" look of HSL darkening.
   * @param {string} hex - The color to darken
   * @param {number} amount - 0 to 1 (e.g. 0.1 is 10% darker)
   * @return {string} hex
   */
  public static darken(hex: string, amount: number = 0.1): string {
    const [r, g, b] = this.hexToRgb(hex);

    // Calculate new color by mixing with black (0)
    // Formula: Current * (1 - amount)
    const remaining = 1 - amount;
    const r2 = Math.round(r * remaining);
    const g2 = Math.round(g * remaining);
    const b2 = Math.round(b * remaining);

    return this.rgbToHex(r2, g2, b2);
  }

  /**
   * Mixes the color with white to create a Tint.
   * cleaner and less "washed out" than HSL lightness adjustment.
   * @param {string} hex - The color to lighten
   * @param {number} amount - 0 to 1 (e.g. 0.1 is 10% lighter)
   * @return {string} hex
   */
  public static lighten(hex: string, amount: number = 0.1): string {
    const [r, g, b] = this.hexToRgb(hex);

    // Calculate new color by mixing with white (255)
    // Formula: Current + ((Target - Current) * amount)
    const r2 = Math.round(r + (255 - r) * amount);
    const g2 = Math.round(g + (255 - g) * amount);
    const b2 = Math.round(b + (255 - b) * amount);

    return this.rgbToHex(r2, g2, b2);
  }


  public static shadeColor(hex: string, percent: number): string {
    let [r, g, b] = Color.hexToRgb(hex);

    r = Math.min(255, Math.max(0, Math.round(r + (r * (percent / 100)))));
    g = Math.min(255, Math.max(0, Math.round(g + (g * (percent / 100)))));
    b = Math.min(255, Math.max(0, Math.round(b + (b * (percent / 100)))));

    return Color.rgbToHex(r, g, b);
  }


  /**
   * Are 2 colors similar to each other?
   * @param {string} color1
   * @param {string} color2
   * @param {number} threshold
   * @return {boolean}
   */
  public static areColorsSimilar(color1: string, color2: string, threshold = 50): boolean {
    const distance = Color.colorDistance(color1, color2);
    return distance < threshold;
  }


  /**
   * Inverts a hex color
   * @param {string} hex
   * @return {string} hex
   */
  public static invertColor(hex: string): string {
    const [r, g, b] = Color.hexToRgb(hex);

    // Invert each color component
    const invertedR = 255 - r;
    const invertedG = 255 - g;
    const invertedB = 255 - b;

    return Color.rgbToHex(invertedR, invertedG, invertedB);
  }


  /**
   * Takes a hex (#fff) and returns an rgba with the provided alpha
   * @param {string} hex
   * @param {number} alpha
   * @return {string} rgba()
   */
  public static alphaColor(hex: string, alpha: number): string {
    const [r, g, b] = this.hexToRgb(hex);

    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }


  /**
   * Gets analogous colors
   * @param {string} hex
   * @return {Array<string>}
   */
  public static getAnalogousColors(hex: string): string[] {
    const [r, g, b] = Color.hexToRgb(hex);
    const [h, s, l] = Color.rgbToHsl(r, g, b);

    const analogousColors: string[] = [];
    const offset = 30; // Offset for analogous colors, usually 30 degrees

    for (let i = -1; i <= 1; i++) {
      if (i !== 0) {
        const newHue = (h + i * offset + 360) % 360;
        const [newR, newG, newB] = Color.hslToRgb(newHue, s, l);
        analogousColors.push(Color.rgbToHex(newR, newG, newB));
      }
    }

    return analogousColors;
  }


  /**
   * Convert hex to rgb
   * @param {string} hex
   * @return {Array} rgb
   */
  public static hexToRgb(hex: string): [number, number, number] {
    // Remove the hash at the start if it's there
    let h = hex.replace(/^#/, '');

    // Handle 3-character hex codes by expanding them to 6-character
    if (h.length === 3) {
      h = h.split('').map((char) => { return char + char; }).join('');
    }

    // Ensure it's a valid 6-character hex code.
    // Checking the characters as well as the length matters: parseInt() on a
    // non-hex string yields NaN, and NaN >> 16 is 0, so an invalid input would
    // otherwise be silently reported as black.
    if (!/^[0-9a-fA-F]{6}$/.test(h)) {
      throw new Error(`Invalid hex color format: ${hex}`);
    }

    // Parse r, g, b values
    const bigint = parseInt(h, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;

    return [r, g, b];
  }


  /**
   * Convert rgb to hex.
   *
   * Channels are rounded and clamped to 0..255, so a value outside that range
   * cannot overflow into the packed integer and produce a malformed string.
   *
   * @param {number} r
   * @param {number} g
   * @param {number} b
   * @return {string}
   */
  public static rgbToHex(r: number, g: number, b: number): string {
    const channel = (value: number) => Math.round(Math.min(255, Math.max(0, value)));

    return `#${((1 << 24) + (channel(r) << 16) + (channel(g) << 8) + channel(b)).toString(16).slice(1).toUpperCase()}`;
  }

  /**
   * Convert rgb to hsl, as [hue 0-360, saturation 0-100, lightness 0-100].
   *
   * @example
   * Color.rgbToHsl(255, 0, 0); // [0, 100, 50]
   */
  public static rgbToHsl(r: number, g: number, b: number): [number, number, number] {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max === min) {
      h = s = 0; // achromatic
    } else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return [h * 360, s * 100, l * 100];
  }

  /**
   * Convert hsl to rgb. Hue wraps, saturation and lightness are 0-100.
   *
   * @example
   * Color.hslToRgb(0, 100, 50); // [255, 0, 0]
   */
  public static hslToRgb(h: number, s: number, l: number): [number, number, number] {
    let r;
    let g;
    let b;
    h /= 360;
    s /= 100;
    l /= 100;

    if (s === 0) {
      r = g = b = l; // achromatic
    } else {
      const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        // The plateau runs to 1/2 and the falling edge to 2/3.
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };

      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }

    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  private static calculateBrightness(r: number, g: number, b: number): number {
    // Calculate the brightness of the color
    return (r * 299 + g * 587 + b * 114) / 1000;
  }

  private static colorDistance(color1: string, color2: string): number {
    const [r1, g1, b1] = Color.hexToRgb(color1);
    const [r2, g2, b2] = Color.hexToRgb(color2);

    const dr = r1 - r2;
    const dg = g1 - g2;
    const db = b1 - b2;

    return Math.sqrt(dr * dr + dg * dg + db * db);
  }
}
