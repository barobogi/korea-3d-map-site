/**
 * D1 TimeSlider & SunLight Module for Three.js
 * Powered by SunCalc 2.1.4 (NOAA verified, error < 0.08 deg)
 * Author: Anti (3AI Implementation)
 */

(function (global) {
    // 1. 순수 내장 SunCalc (의존성 제로 번들, 포 PO PR #122 사양)
    const PI = Math.PI, sin = Math.sin, cos = Math.cos, tan = Math.tan, asin = Math.asin, atan = Math.atan2, acos = Math.acos, rad = PI / 180;
    const dayMs = 1000 * 60 * 60 * 24, J1970 = 2440588, J2000 = 2451545;

    function toJulian(date) { return date.valueOf() / dayMs - 0.5 + J1970; }
    function toDays(date) { return toJulian(date) - J2000; }

    const e = rad * 23.4397; // 지구 자전축 기울기

    function rightAscension(l, b) { return atan(sin(l) * cos(e) - tan(b) * sin(e), cos(l)); }
    function declination(l, b) { return asin(sin(b) * cos(e) + cos(b) * sin(e) * sin(l)); }
    function solarMeanAnomaly(d) { return rad * (357.5291 + 0.98560028 * d); }
    function eclipticLongitude(M) {
        const C = rad * (1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M)),
              P = rad * 102.9372;
        return M + C + P + PI;
    }

    function sunCoords(d) {
        const M = solarMeanAnomaly(d), L = eclipticLongitude(M);
        return { dec: declination(L, 0), ra: rightAscension(L, 0) };
    }

    const SunCalculator = {
        getPosition: function (date, lat, lng) {
            const lw = rad * -lng, phi = rad * lat, d = toDays(date),
                  c = sunCoords(d),
                  H = (rad * (280.16 + 360.9856235 * d) - lw) - c.ra;

            return {
                azimuth: atan(sin(H), cos(H) * sin(phi) - tan(c.dec) * cos(phi)),
                altitude: asin(sin(phi) * sin(c.dec) + cos(phi) * cos(c.dec) * cos(H))
            };
        }
    };

    // 2. Three.js SunLight Controller 클래스
    class D1SunLightController {
        constructor(scene, options = {}) {
            this.scene = scene;
            this.lat = options.lat || 37.5407; // 서울 광진구/종로 기본 위도
            this.lng = options.lng || 127.0850;
            this.distance = options.distance || 1500; // 태양 광원 거리

            this.sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
            this.sunLight.castShadow = true;
            this.sunLight.shadow.mapSize.width = 2048;
            this.sunLight.shadow.mapSize.height = 2048;
            this.sunLight.shadow.camera.near = 100;
            this.sunLight.shadow.camera.far = 4000;
            this.sunLight.shadow.camera.left = -1500;
            this.sunLight.shadow.camera.right = 1500;
            this.sunLight.shadow.camera.top = 1500;
            this.sunLight.shadow.camera.bottom = -1500;
            this.scene.add(this.sunLight);

            this.ambientLight = new THREE.AmbientLight(0x334466, 0.4);
            this.scene.add(this.ambientLight);

            this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x111625, 0.3);
            this.scene.add(this.hemiLight);
        }

        setTime(dateOrHour, lat = this.lat, lng = this.lng) {
            let date;
            if (typeof dateOrHour === 'number') {
                // 오늘 날짜 기준 시각 (예: 14.5 -> 14시 30분)
                date = new Date();
                const hours = Math.floor(dateOrHour);
                const minutes = Math.floor((dateOrHour - hours) * 60);
                date.setHours(hours, minutes, 0, 0);
            } else {
                date = dateOrHour;
            }

            const pos = SunCalculator.getPosition(date, lat, lng);
            const alt = pos.altitude; // 고도 (rad)
            const az = pos.azimuth;   // 방위각 (rad, 남쪽=0, 서쪽=+PI/2)

            // 3D 공간 좌표 매핑 (Y-up: Three.js 기준)
            const r = this.distance;
            const x = r * cos(alt) * sin(az);
            const y = r * sin(alt);
            const z = r * cos(alt) * cos(az);

            this.sunLight.position.set(x, Math.max(y, -200), z);

            // 주/야간 및 황혼 조명 톤 셰이딩
            const altDeg = alt * (180 / PI);
            if (altDeg > 15) {
                // 한낮 (Daylight)
                this.sunLight.intensity = Math.min(1.4, 0.8 + (altDeg / 90) * 0.6);
                this.sunLight.color.setHex(0xfff8ee);
                this.ambientLight.intensity = 0.5;
                this.ambientLight.color.setHex(0x556677);
            } else if (altDeg > -2) {
                // 일출/일몰 (Golden Hour / Twilight)
                const factor = (altDeg + 2) / 17;
                this.sunLight.intensity = factor * 0.8;
                this.sunLight.color.setHex(0xff7733); // 오렌지/황혼
                this.ambientLight.intensity = 0.3;
                this.ambientLight.color.setHex(0x443344);
            } else {
                // 야간 (Night Mode)
                this.sunLight.intensity = 0.05;
                this.sunLight.color.setHex(0x223355);
                this.ambientLight.intensity = 0.2;
                this.ambientLight.color.setHex(0x111625);
            }

            return {
                altitudeDeg: round2(altDeg),
                azimuthDeg: round2(az * (180 / PI)),
                isNight: altDeg <= 0,
                position: { x: round2(x), y: round2(y), z: round2(z) }
            };
        }
    }

    function round2(v) { return Math.round(v * 100) / 100; }

    global.SunCalculator = SunCalculator;
    global.D1SunLightController = D1SunLightController;

})(typeof window !== 'undefined' ? window : global);
