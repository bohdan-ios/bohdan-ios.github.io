// All dimensions are in island units. Y is up, +Z faces the opening camera.
document.getElementById('isles').createModels = () => {
    'use strict';
    const tau = Math.PI * 2;
    const { cos, sin } = Math;
    const white = 0xfffbef, snow = 0xecfaff, gold = 0xffb323, red = 0xfa4837;
    const ink = 0x203454, wood = 0x985238, plank = 0xdf9558, mint = 0x21c5bd;
    let vertices, ox, oy, oz, yaw, scale;

    function mesh(build) {
        vertices = [];
        ox = oy = oz = yaw = 0;
        scale = 1;
        build();
        return new Float32Array(vertices);
    }

    function at(x, y, z, angle, size, build) {
        const save = [ox, oy, oz, yaw, scale];
        ox += (x * cos(yaw) + z * sin(yaw)) * scale;
        oz += (z * cos(yaw) - x * sin(yaw)) * scale;
        oy += y * scale;
        yaw += angle;
        scale *= size;
        build();
        [ox, oy, oz, yaw, scale] = save;
    }

    function point(x, y, z) {
        return [ox + (x * cos(yaw) + z * sin(yaw)) * scale, oy + y * scale,
            oz + (z * cos(yaw) - x * sin(yaw)) * scale];
    }

    function face(color, a, b, c, d) {
        const rgb = [(color >> 16) / 255, (color >> 8 & 255) / 255, (color & 255) / 255];
        vertices.push(...a, ...rgb, ...b, ...rgb, ...c, ...rgb);
        if (d) vertices.push(...a, ...rgb, ...c, ...rgb, ...d, ...rgb);
    }

    function box(x, y, z, w, h, d, color, tilt = 0) {
        const corners = [];
        for (const j of [-1, 1]) for (const k of [-1, 1]) for (const i of [-1, 1]) {
            const a = i * w / 2, b = j * h / 2;
            corners.push(point(x + a * cos(tilt) - b * sin(tilt), y + a * sin(tilt) + b * cos(tilt), z + k * d / 2));
        }
        for (const indices of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6]]) {
            face(color, ...indices.map(i => corners[i]));
        }
    }

    function ring(x, y, z, w, d, n) {
        return Array.from({ length: n }, (_, i) => point(x + w * cos(tau * i / n), y, z + d * sin(tau * i / n)));
    }
    function join(lower, upper, color) {
        for (let i = 0; i < lower.length; i++) {
            const j = (i + 1) % lower.length;
            face(color, lower[i], lower[j], upper[j], upper[i]);
        }
    }
    function tube(x, y, z, bottom, top, h, color, n = 12) {
        const lo = ring(x, y, z, bottom, bottom, n);
        const hi = ring(x, y + h, z, top, top, n);
        join(lo, hi, color);
        for (let i = 1; i < n - 1; i++) {
            face(color, hi[0], hi[i], hi[i + 1]);
            face(color, lo[0], lo[i], lo[i + 1]);
        }
    }
    function ball(x, y, z, w, h, d, color, n = 10) {
        let last;
        for (let i = 0; i <= n / 2; i++) {
            const a = tau * i / n - Math.PI / 2;
            const row = ring(x, y + h * sin(a), z, w * cos(a), d * cos(a), n);
            if (last) join(last, row, color);
            last = row;
        }
    }

    // The checklist and the island use the same models, including their colours.
    const objects = {
        Duck() {
            ball(0, .27, 0, .43, .29, .43, 0xffce1b, 14);
            ball(0, .62, .14, .33, .33, .32, 0xffd225, 14);
            ball(0, .57, .43, .24, .09, .15, 0xff6518);
            for (const side of [-1, 1]) {
                ball(side * .16, .68, .42, .048, .06, .048, ink);
                ball(side * .33, .31, -.02, .15, .18, .29, 0xffad13);
            }
        },
        Mushroom() {
            tube(0, 0, 0, .25, .15, .48, 0xffebc4);
            ball(0, .5, 0, .48, .14, .48, white);
            ball(0, .61, 0, .5, .35, .5, 0xf62836, 14);
            ball(0, .94, 0, .14, .045, .14, white);
            for (let i = 0; i < 6; i++) ball(.4 * sin(i * tau / 6), .76, .4 * cos(i * tau / 6), .095, .09, .095, white);
        },
        Gift() {
            box(0, .33, 0, .72, .66, .72, 0x9b3cf1);
            box(0, .6, 0, .79, .18, .79, 0xc65af7);
            box(0, .35, 0, .81, .71, .14, gold);
            box(0, .35, 0, .14, .71, .81, gold);
            for (const side of [-1, 1]) box(side * .14, .79, 0, .27, .16, .19, 0xffdf32, side * .5);
        },
        Camera() {
            box(0, .32, 0, .92, .58, .46, 0x1593ed);
            box(0, .6, 0, .92, .11, .47, snow);
            box(0, .69, 0, .38, .12, .32, ink);
            box(.3, .69, 0, .14, .1, .17, red);
            ball(0, .33, .25, .25, .25, .12, white, 16);
            ball(0, .33, .33, .19, .19, .1, ink, 16);
            ball(-.05, .39, .42, .05, .05, .02, snow);
        },
        Bunny() {
            for (const side of [-1, 1]) {
                ball(.16 * side, .76, 0, .125, .35, .12, 0xff86bc);
                ball(.16 * side, .82, .065, .068, .22, .07, 0xffd7e6);
            }
            ball(0, .33, 0, .42, .37, .35, 0xff91c8, 14);
            for (const side of [-1, 1]) ball(side * .15, .36, .323, .042, .058, .04, ink);
            ball(0, .26, .33, .105, .075, .05, white);
            ball(0, .31, .37, .038, .028, .035, red);
        },
        Crown() {
            tube(0, .04, 0, .31, .41, .38, 0xffa710);
            tube(0, .02, 0, .34, .34, .11, 0xffdf42);
            for (let i = 0; i < 6; i++) at(0, 0, 0, i * tau / 6, 1, () => {
                tube(0, .39, .32, .19, .028, .37, 0xffd221, 5);
                ball(0, .78, .32, .064, .064, .064, gold);
                ball(0, .26, .375, .072, .078, .04, 0xde1b45);
            });
        },
        Rocket() {
            tube(0, .18, 0, .25, .25, .58, white);
            tube(0, .76, 0, .27, 0, .38, red);
            ball(0, .51, .235, .145, .145, .045, ink, 14);
            ball(0, .51, .263, .1, .1, .05, 0x25cbf5);
            for (const side of [-1, 1]) box(.265 * side, .23, 0, .17, .44, .28, red, side * .45);
        },
        Potion() {
            ball(0, .34, 0, .37, .36, .37, 0x21d5cb, 14);
            tube(0, .58, 0, .15, .15, .24, mint);
            tube(0, .75, 0, .21, .21, .11, white);
            tube(0, .86, 0, .125, .16, .15, wood);
            ball(-.13, .48, .29, .058, .082, .05, white);
        },
        Apple() {
            for (const s of [-1, 1]) ball(.14*s, .37, 0, .31, .35, .38, 0xe62235);
            box(0, .77, 0, .07, .28, .075, wood, -.2);
            ball(.16, .83, 0, .17, .065, .11, 0x68ce3b);
            ball(-.2, .54, .33, .055, .077, .04, 0xffbbbb);
        },
        Cactus() {
            tube(0, 0, 0, .23, .32, .33, 0xe76737);
            tube(0, .29, 0, .35, .35, .11, 0xff9141);
            tube(0, .39, 0, .31, .31, .025, wood);
            ball(0, .69, 0, .205, .39, .205, 0x25b25a);
            for (const s of [-1, 1]) {
                box(.21*s, .64, 0, .23, .125, .13, 0x209f44);
                ball(.29*s, .72, 0, .09, .16, .1, 0x54c738);
            }
            ball(-.1, 1.02, 0, .12, .1, .12, 0xff4890);
        },
        Robot() {
            box(0, .22, 0, .52, .42, .38, 0x4776d9);
            box(0, .61, 0, .73, .5, .52, snow);
            box(0, .6, .26, .61, .34, .09, ink);
            for (const s of [-1, 1]) {
                box(.15*s, .61, .31, .078, .16, .02, 0x64faff);
                box(.38*s, .57, 0, .11, .22, .24, 0x245cbe);
                box(.35*s, .22, 0, .13, .24, .26, white);
            }
            tube(0, .85, 0, .035, .035, .16, ink);
            ball(0, 1.03, 0, .092, .092, .092, red);
        },
        Cupcake() {
            tube(0, 0, 0, .27, .4, .44, 0x9d59ed);
            for (let i = 0; i < 3; i++) {
                const r = .42 - .105*i;
                ball(0, .46 + i*.15, 0, r, .16, r, i % 2 ? 0xff78be : 0xffb5d2);
            }
            ball(0, .96, 0, .1, .1, .1, red);
        },
        Hat() {
            tube(0, .03, 0, .53, .53, .11, ink, 16);
            tube(0, .14, 0, .32, .38, .59, 0x393156, 16);
            tube(0, .15, 0, .345, .36, .16, red, 16);
            box(0, .235, .35, .17, .14, .04, gold);
        },
        Bee() {
            ball(0, .32, 0, .4, .34, .42, gold, 12);
            for (const s of [-1, 1]) {
                ball(.24*s, .69, -.04, .21, .22, .13, snow);
                ball(.15*s, .38, .39, .054, .065, .05, ink);
                ball(.25*s, .31, -.05, .16, .29, .11, ink);
                ball(.38*s, .3, .11, .052, .19, .095, ink);
            }
            ball(0, .32, -.3, .29, .24, .17, ink);
        },
        Drum() {
            tube(0, .05, 0, .39, .39, .54, red, 16);
            for (const y of [0, .56]) tube(0, y, 0, .44, .44, .1, gold, 16);
            tube(0, .65, 0, .38, .38, .02, white, 16);
            for (let i = 0; i < 12; i++) at(0, 0, 0, i*tau/12, 1, () => {
                box(0, .33, .39, .05, .52, .04, white, i % 2 ? .4 : -.4);
            });
        },
        Penguin() {
            ball(0, .49, 0, .38, .47, .34, ink, 12);
            ball(0, .4, .2, .29, .32, .17, white);
            ball(0, .57, .36, .115, .055, .1, 0xff7d16);
            for (const s of [-1, 1]) {
                ball(.15*s, .68, .29, .057, .073, .05, white);
                ball(.15*s, .67, .33, .034, .047, .02, ink);
                ball(.2*s, .07, .1, .14, .073, .2, gold);
                ball(.35*s, .39, 0, .116, .24, .125, ink);
            }
        },
        Radio() {
            box(0, .34, 0, .94, .67, .44, 0xff6d36);
            ball(-.18, .32, .22, .23, .23, .05, ink);
            ball(-.18, .32, .265, .1, .1, .025, 0x65789b);
            box(.24, .47, .225, .29, .13, .04, white);
            for (const x of [.16,.33]) ball(x, .24, .22, .066, .066, .065, ink);
            box(-.31, .85, 0, .035, .48, .035, ink, .31);
            box(.18, .71, 0, .26, .09, .21, white);
        },
        Burger() {
            ball(0, .17, 0, .43, .17, .43, 0xf5a72a);
            tube(0, .24, 0, .47, .47, .11, 0x5fbc30);
            tube(0, .34, 0, .46, .46, .15, 0x783326);
            box(0, .52, 0, .75, .07, .75, 0xffcf24);
            ball(0, .62, 0, .45, .215, .45, 0xea8f26);
            for (let i = 0; i < 7; i++) ball(.24*sin(i), .8, .24*cos(i), .04, .022, .025, white, 6);
        },
        Lantern() {
            tube(0, .04, 0, .36, .32, .15, ink, 8);
            tube(0, .18, 0, .25, .3, .48, 0xffda45, 8);
            for (let i = 0; i < 4; i++) at(0, 0, 0, .785 + i*tau/4, 1, () => {
                box(0, .42, .27, .055, .49, .055, ink);
            });
            tube(0, .66, 0, .41, .11, .25, 0x277082, 8);
            ball(0, .95, 0, .078, .078, .078, gold);
        },
        Carrot() {
            tube(0, .025, 0, .135, .31, .65, 0xff6e14, 10);
            for (const s of [-1, 0, 1]) box(.11*s, .79, 0, .12, .4, .13, 0x4cbd39, -.55*s);
            for (const y of [.31,.52]) box(.06, y, .14 + .22*y, .19, .045, .05, 0xf0430f);
        }
    };

    function tower() {
        tube(0, 0, 0, 1.05, 1, .28, ink, 16);
        for (let i = 0; i < 5; i++) tube(0, .28 + i * .65, 0, .9 - .075 * i, .825 - .075 * i, .65, i % 2 ? red : white, 20);
        for (let i = 0; i < 4; i++) at(0, 0, 0, i * tau / 4, 1, () => {
            box(0, 1.85, .708, .27, .41, .13, ink);
            box(0, 1.86, .777, .16, .29, .02, 0x68d4eb);
        });
        box(0, .64, .87, .44, .81, .13, ink);
        box(0, .61, .94, .31, .71, .06, 0x1389ab);
        tube(0, 3.52, 0, .76, .86, .18, ink, 16);
        tube(0, 3.7, 0, .49, .49, .74, 0xffd645, 12);
        for (let i = 0; i < 8; i++) at(0, 0, 0, i * tau / 8, 1, () => {
            box(0, 4.07, .49, .07, .8, .07, ink);
            box(0, 3.89, .8, .045, .37, .045, ink);
            box(0, 4.08, .8, .68, .05, .05, ink);
        });
        tube(0, 4.43, 0, .74, .74, .1, ink);
        tube(0, 4.53, 0, .77, .14, .49, red);
        tube(0, 5, 0, .046, .046, .62, ink);
        ball(0, 5.62, 0, .1, .1, .1, gold);
        box(.32, 5.39, 0, .6, .28, .05, red);
    }

    function cabin(roof, walls) {
        box(0, .78, 0, 2.18, 1.56, 1.86, walls);
        box(0, .16, 0, 2.3, .32, 2, wood);
        box(0, 1.48, 0, 1.49, 1.49, 1.85, walls, .785);
        box(.66, 2.34, -.46, .35, 1.19, .42, wood);
        box(.66, 2.94, -.46, .45, .16, .52, white);
        for (const s of [-1, 1]) {
            box(.66 * s, 2.06, 0, 1.93, .22, 2.34, roof, -s * .785);
            box(.99 * s, .86, .94, .14, 1.63, .11, white);
            box(1.1 * s, .92, 0, .05, .76, .89, ink);
            for (const j of [-1, 1]) box(1.14 * s, .92, .19 * j, .05, .58, .31, 0xffc247);
        }
        box(-.37, .64, .97, .66, 1.25, .12, ink);
        box(-.37, .59, 1.05, .5, 1.16, .1, red);
        ball(-.22, .54, 1.13, .05, .05, .05, gold);
        box(.48, .93, .97, .64, .66, .1, white);
        box(.48, .93, 1.04, .49, .5, .07, 0x2a6897);
        box(.48, .93, 1.09, .064, .53, .05, white);
        box(.48, .93, 1.09, .53, .064, .05, white);
        box(-.37, .09, 1.25, 1, .18, .4, plank);
        ball(0, 1.9, .96, .21, .21, .07, ink);
        ball(0, 1.9, 1, .14, .14, .06, 0xffdb6c);
    }

    function tree(winter, round) {
        tube(0, 0, 0, .17, .11, 1.35, wood, 8);
        if (round) {
            ball(0, 1.6, 0, .86, 1.13, .79, round, 10);
            ball(.47, 1.33, .17, .54, .69, .57, round, 8);
        } else for (let i = 0; i < 3; i++) {
            const r = .87 - i * .15;
            tube(0, .53 + i * .62, 0, r, .02, 1.35, [0x117768, 0x169a73, 0x3ab578][i], 9);
            if (winter) tube(0, .78 + i * .62, 0, r * .9, .02, 1.18, snow, 9);
        }
    }

    function pier() {
        for (let i = 0; i < 8; i++) box(0, -.15, i * .3, 1.7, .14, .28, i % 2 ? plank : 0xedac6c);
        for (const s of [-1, 1]) for (const z of [0, 1.1, 2.2]) {
            tube(.77 * s, -.74, z, .1, .1, 1, wood, 8);
            tube(.77 * s, .11, z, .114, .114, .09, white, 8);
        }
    }

    function boat() {
        box(0, 0, 0, 2.04, .35, .75, red);
        box(0, .18, 0, 2.14, .12, .81, white);
        box(0, .25, 0, 1.9, .06, .59, plank);
        box(0, 1.12, 0, .06, 1.9, .06, ink);
        face(white, point(-.06, 1.98, 0), point(-.06, .47, 0), point(-.98, .47, 0));
        face(gold, point(.07, 1.82, 0), point(.07, .47, 0), point(.93, .47, 0));
        box(.19, 2.03, 0, .39, .22, .05, red);
    }

    function tent(color) {
        for (const s of [-1, 1]) box(s * .55, .79, 0, 2.05, .12, 2.32, color, -s * .98);
        face(color, point(-1.1, 0, -1.14), point(1.1, 0, -1.14), point(0, 1.62, -1.14));
        face(ink, point(-1.1, 0, 1.14), point(1.1, 0, 1.14), point(0, 1.62, 1.14));
        for (const s of [-1, 1]) box(s * .78, .82, 1.16, .082, 2.12, .08, plank, s * .65);
        box(0, 1.66, 0, .1, .1, 2.76, wood);
    }

    function snowman() {
        ball(0, .47, 0, .56, .57, .56, snow);
        ball(0, 1.24, 0, .43, .44, .43, white);
        tube(0, .86, 0, .45, .45, .18, red);
        tube(0, 1.56, 0, .48, .48, .09, ink);
        tube(0, 1.61, 0, .31, .3, .43, ink);
        box(0, 1.19, .47, .1, .12, .25, 0xff731b);
        for (const s of [-1, 1]) ball(.16 * s, 1.32, .39, .042, .055, .042, ink);
        for (let i = 0; i < 3; i++) ball(0, .32 + .19 * i, .54, .055, .06, .055, ink);
    }

    function campfire() {
        for (let i = 0; i < 8; i++) ball(.72 * cos(i * tau / 8), .16, .72 * sin(i * tau / 8), .27, .21, .27, 0x807683, 6);
        for (let i = 0; i < 3; i++) at(0, 0, 0, i * 2.1, 1, () => {
            box(0, .22, .21, 1.07, .25, .22, wood);
            tube(0, .32, .26, .24, 0, .68 + i * .22, i === 1 ? gold : 0xf85122, 6);
        });
    }

    function barrel() {
        tube(0, 0, 0, .32, .32, .74, plank);
        for (const y of [.13, .56]) tube(0, y, 0, .334, .334, .08, ink);
        tube(0, .74, 0, .27, .27, .01, wood);
    }

    function garland() {
        for (const x of [-1.55, 1.55]) tube(x, 0, 0, .04, .04, 1.72, wood, 6);
        for (let i = -3; i <= 3; i++) {
            const x = i * .44;
            const height = t => 1.29 + .142 * t * t;
            const y = height(x);
            box(x, y, 0, .47, .025, .025, ink, x * .27);
            face([red, gold, mint, white][i + 3 & 3], point(x - .18, height(x - .18), 0),
                point(x + .18, height(x + .18), 0), point(x, y - .35, 0));
        }
    }

    // Props can share a line of sight. Raised positions sit on stacks of
    // books, keeping the tokens legible when the player tilts the camera.
    function books(x, z, angle) {
        at(x, 0, z, angle, 1, () => {
            for (let i = 0; i < 3; i++) at(0, i*.16, 0, i % 2 ? .27 : 0, 1, () => {
                const cover = [0x284c93, 0xea5c3d, 0x288375][i];
                box(0, .08, 0, .69, .16, .55, cover);
                box(.015, .08, 0, .67, .093, .56, white);
            });
        });
    }

    // [x, height, z]. Only put distractors in spots where a neighbouring
    // object might block the centre of the target in the hint view.
    const sites = [
        {
            name: 'Beacon Bay', ground: 0x90cf55, edge: 0xffdb82, water: '#1abcca',
            spots: [
                [-1.9,0,3.28], [2.7,0,1.52], [-3.75,0,.5], [1.2,0,-3.75], [-2.7,0,-2.65],
                [.27,0,.62], [.55,-.08,5.45], [-.46,0,-3.45], [-1.15,0,3.65], [-.42,.48,3.35],
                [-.79,0,2.54], [.18,0,2.4], [.79,.48,1.76], [1.58,.75,2.86], [2.58,0,2.27],
                [3.38,0,1.21], [-2.52,0,2.64], [-2.89,0,.76], [-2.27,.48,.23], [-.49,0,.57],
                [-3.55,0,-.27], [.39,0,-3.6], [1.82,.48,-2.98], [-1.48,0,-2.83]
            ],
            decoySpots: [
                [3.9,0,-1.17], [2.02,0,1.19], [.54,-.08,4.61]
            ],
            trees: [[-3,-1.25,.9],[-2.3,-2,.61],[3,-2.36,.85],[3.73,.24,.55],[-3.3,1.98,.75]],
            build() {
                at(-1.24, 0, -1, .33, 1, tower);
                at(1.69, 0, -.72, -.32, .88, () => cabin(red, 0xffcb59));
                at(1.58, 0, 2.86, 0, 1, barrel);
                at(1.91, 0, 2.28, 0, .76, barrel);
                at(.46, 0, 3.7, .03, 1, pier);
                at(2.73, -.55, 4.86, -.45, .87, boat);
                // Striped parasol and sun mat.
                at(-1.87, 0, 1.75, .3, 1, () => {
                    tube(0, 0, 0, .047, .047, 1.55, wood);
                    const brim = ring(0, 1.37, 0, .94, .94, 12);
                    for (let i = 0; i < 12; i++) face(i % 2 ? white : 0xff6041, point(0, 1.77, 0), brim[i], brim[(i + 1) % 12]);
                    box(.4, .045, .37, .76, .08, 1.67, mint);
                    for (const s of [-1, 1]) box(.4, .09, .37 + s * .58, .76, .01, .14, white);
                });
            }
        },
        {
            name: 'Maple Camp', ground: 0xe4af4c, edge: 0xb96b38, water: '#209eaa',
            spots: [
                [0,0,3.65], [-3.4,0,1.53], [3.5,0,.35], [1.38,0,-2.48], [-2.4,0,-2.84],
                [2.48,0,2.68], [-1.5,0,.54], [-3.84,0,-.5], [.22,0,-3.9], [-1.48,0,3.56],
                [-.75,.48,3.46], [.78,0,3.61], [1.36,.48,3.03], [1.52,0,2.23], [-1.05,.4,2.43],
                [-.22,.4,2.67], [-2.55,.48,1.34], [-.62,0,.19], [1.03,0,.19], [1.83,.24,1.24],
                [3.36,0,1.25], [3.15,0,2.07], [1.62,0,-3.34], [-.66,0,-3.95], [-2.26,0,-3.55],
                [-3.87,0,.45], [-5.19,-.08,2.65]
            ],
            decoySpots: [
                [-1.92,0,1.98], [-1.41,0,1.35], [2.62,0,1.54], [.6,.48,-3.23], [-3.17,0,-.44],
                [-4.57,-.08,2.22]
            ],
            trees: [[-3.38,-1.86,.75],[-1.2,-3.35,.86],[.21,-2.36,1.3],[2.46,-2.48,1.05],[3.68,-.99,.88],[-2.55,2.67,.61]],
            build() {
                at(0, 0, -.72, -.12, 1, garland);
                at(-2, 0, -1.18, .48, .9, () => tent(0xe4482a));
                at(2.08, 0, -.58, -.54, .82, () => tent(0x168e9a));
                at(.26, 0, 1.13, 0, .84, campfire);
                at(-.53, 0, 2.58, -.28, 1, () => {
                    box(0, .33, 0, 2, .14, .46, plank);
                    for (const x of [-.78, .78]) box(x, .16, 0, .19, .32, .37, wood);
                });
                at(-3.75, 0, 1.78, -1.06, .85, pier);
                for (let i = 0; i < 5; i++) box(1.6 + .19 * i, .12, 1, .18, .23, 1.14, i % 2 ? wood : plank);
            }
        },
        {
            name: 'Snowfall', ground: 0xd4e8ff, edge: 0x86c9fe, water: '#568ad0',
            spots: [
                [.04,0,3.56], [2.52,0,2.42], [3.77,0,-.38], [1.64,0,-3.35], [-3.72,0,.53],
                [-1.32,0,-3.7], [-2.86,0,2.32], [.1,0,1.32], [.81,0,3.78], [1.58,.48,3.3],
                [2.28,0,3.12], [3.14,0,2.02], [2.44,.48,1.57], [1.91,0,.86], [1.08,0,.82],
                [.14,0,2.2], [.52,0,2.93], [-.67,.48,2.94], [-1.72,.4,2.33], [-1.44,.4,3.02],
                [-1.26,0,3.77], [-.64,0,3.81], [-.63,0,1.66], [-2.11,0,1.44], [-2.76,0,.53],
                [-3.78,0,-.37], [-3.48,.48,-.97], [-.48,0,-3.72], [.4,.48,-3.38], [1.13,0,-2.65],
                [1.32,0,-1.72], [3.24,0,-1.66], [3.02,0,.48], [-2.25,0,3.21], [-2.32,0,-.29]
            ],
            decoySpots: [
                [-1.46,0,1.14], [-2.11,0,-2.95], [3.84,0,-1.18], [.54,0,-.04]
            ],
            trees: [[-3.1,-1.6,.9],[-2.32,-2.82,.6],[2.57,-2.36,1.1],[3.38,1.18,.64],[-2.85,1.39,.72]],
            build() {
                at(-.64, 0, -1.33, .18, 1.21, () => cabin(snow, 0xb45937));
                at(2.33, 0, -.46, -.45, .91, () => cabin(red, 0x2a98ba));
                at(-.57, 0, .5, .18, .81, garland);
                at(1.22, 0, 1.94, -.3, 1, snowman);
                at(-1.6, 0, 2.67, .36, .9, () => {
                    for (const s of [-1, 1]) box(s * .38, .13, 0, .09, .26, 1.58, red);
                    for (let i = -2; i <= 2; i++) box(i * .18, .33, 0, .16, .13, 1.28, plank);
                });
            }
        }
    ];

    function landscape(site) {
        const winter = site === sites[2], autumn = site === sites[1];
        // A bevel around the shore, with sea foam, rock and orchard layers.
        tube(0, -.68, 0, 5.12, 5.12, .014, winter ? 0x80bfee : 0x8cece0, 32);
        tube(0, -.67, 0, 4.98, 4.76, .44, site.edge, 32);
        tube(0, -.23, 0, 4.76, 4.44, .23, site.ground, 32);
        for (const [x, z, size] of site.trees) {
            const leaves = autumn ? (z < -2.5 ? 0xf56526 : 0xffb62a) : 0x58ba46;
            at(x, 0, z, 0, size, () => tree(winter, !winter && x < 0 && leaves));
        }
        site.build();
        for (const [x, y, z] of [...site.spots, ...site.decoySpots]) {
            if (y === .48) books(x, z, Math.atan2(x, z));
        }
        for (let i = 0; i < 8; i++) {
            ball(.6 * sin(i * .75) - .05, .012, i * .48, .35, .03, .215, winter ? 0x98c3ec : 0xffe1a1, 8);
        }
        for (let i = 0; i < 15; i++) {
            const a = 1.02 + i * .29;
            at(4.18 * sin(a), 0, 4.18 * cos(a), a, 1, () => {
                if (i % 4 < 2) {
                    box(0, .29, 0, .105, .58, .105, wood);
                    box(.59, .26, -.079, 1.23, .14, .084, plank);
                } else {
                    ball(0, .18, 0, .52, .38, .35, winter ? snow : 0x379a62, 8);
                    ball(.33, .12, .04, .35, .29, .33, winter ? snow : 0x65ad43, 8);
                }
            });
        }
        // Tufts of grass, scattered leaves and small drifts.
        for (let i = 0; i < 76; i++) {
            const a = i * 2.21, r = 1 + (i * 37 % 31) / 10;
            const x = sin(a) * r, z = cos(a) * r;
            if (winter || autumn) {
                ball(x, .015, z, .105, .04, .065, winter ? 0xb7deef : 0xe9731f, 6);
            } else {
                for (const s of [-1, 1]) face(i % 3 ? 0x69b64e : 0xbcdc45,
                    point(x - .055, 0, z), point(x + .05, 0, z), point(x + s * .12, .18, z + .07));
            }
        }
        for (let i = 0; i < 44; i++) {
            const a = i * 2.4, r = 1.5 + (i * 17 % 26) / 10;
            const x = r * sin(a), z = r * cos(a);
            if (site.spots.some(([u,,v]) => Math.hypot(u - x, v - z) < .6)) continue;
            if (i % 3 === 0) {
                ball(x, .055, z, .2, .145, .21, winter ? 0xb2cfe8 : 0x829a80, 6);
            } else {
                tube(x, 0, z, .065, .025, .21, 0x238760, 5);
                ball(x, .21, z, .094, .09, .094, [red, white, gold, 0xff69b6][i % 4], 6);
            }
        }
        for (let i = 0; i < 27; i++) {
            const a = i * 1.66, r = 5.3 + (i % 4) * .64;
            const x = sin(a) * r, z = cos(a) * r;
            if (i % 3) box(x, -.66, z, .35 + (i % 5) / 8, .012, .08, 0xaff5ff);
            else {
                tube(x, -.68, z, .61, .66, .025, winter ? 0x95cbff : 0x78e5dd);
                ball(x, -.61, z, .46, .36, .43, winter ? 0xc5ebff : 0x637e96, 8);
                ball(x + .35, -.64, z + .16, .3, .22, .35, winter ? 0x9ad8f2 : 0x8ca4ad, 8);
            }
        }
    }

    return {
        sites,
        items: Object.keys(objects),
        island: site => mesh(() => landscape(site)),
        // All distractors share one draw call and one picking ID.
        clutter: (spots, names, size) => mesh(() => {
            spots.forEach(([x, y, z], i) => {
                const angle = Math.atan2(x, z) + .65 * sin(i * 2.4);
                at(x, y, z, angle, size * (.92 + .08 * cos(i)), objects[names[i % names.length]]);
            });
        }),
        item: (name, x = 0, y = 0, z = 0, angle = 0, size = 1) =>
            mesh(() => at(x, y, z, angle, size, objects[name]))
    };
};
