"""Dollop food renderer: vessels, bases and the ingredient library."""
import math
import numpy as np
from kit import *

# ================================================================== materials
defmat('glaze', 'f6f3ec', rough=.22, coat=.6, var=0)
defmat('stone', 'd9d2c4', rough=.4, coat=.25, var=0, spots=('6d6255', 38, .16, .05))
defmat('dark', '2b2c30', rough=.35, coat=.3, var=0, spots=('45474d', 40, .2, .1))
defmat('blueglaze', '2f5fae', rough=.2, coat=.7, var=0, spots=('1f4688', 5, .4, .5))
defmat('greenglaze', '3f7d5e', rough=.2, coat=.7, var=0, spots=('2b5f45', 5, .4, .5))
defmat('pinkglaze', 'eeb2b0', rough=.22, coat=.6, var=0)
defmat('yellowglaze', 'f0bf4c', rough=.22, coat=.6, var=0)
defmat('enamel', [(0, 'f8f6f0'), (.52, 'f8f6f0'), (.56, '20439c'), (.64, '20439c'), (.68, 'f8f6f0'), (1, 'f8f6f0')], rough=.18, coat=.7, var=0)
defmat('iron', '1c1c1d', rough=.5, var=0, bump=(.15, 70), spec=.6)
defmat('steel', 'b9babd', rough=.28, metal=1, var=0)
defmat('wood', 'b67c48', rough=.55, var=0, spots=('8f5a30', 3.2, .5, .6))
defmat('slate', '3a3d41', rough=.7, var=0, bump=(.3, 18))
defmat('glass', 'e9f1f4', rough=.1, coat=1, sss=.1, var=0)
defmat('paper', 'e9dcc3', rough=.85, var=0, bump=(.4, 9))
defmat('linen', 'f3eee4', rough=.95, var=0, bump=(.3, 90))

defmat('rice', 'fff6e2', rough=.42, sss=.15, var=.05)
defmat('rice_brown', 'd3b68a', rough=.5, var=.16)
defmat('rice_yellow', 'f2bf3e', rough=.45, var=.12)
defmat('rice_red', 'd9642c', rough=.42, var=.16, coat=.15)
defmat('rice_fried', 'dfb274', rough=.45, var=.16, coat=.15)
defmat('grain', 'c79a5e', rough=.55, var=.2)
defmat('couscous', 'ecc77f', rough=.6, var=.14)
defmat('pasta', 'f0cd7c', rough=.36, coat=.25, var=.07)
defmat('pasta_red', 'e0793a', rough=.32, coat=.4, var=.1, spots=('c2411c', 7, .45, .35))
defmat('pasta_green', 'cfc163', rough=.32, coat=.4, var=.08, spots=('5c8a2c', 8, .5, .35))
defmat('pasta_cream', 'f4dfae', rough=.3, coat=.4, var=.05)
defmat('pasta_dark', '8a4f28', rough=.26, coat=.5, var=.14)
defmat('noodle', 'efcf86', rough=.3, coat=.35, var=.08)
defmat('noodle_white', 'f6f3ea', rough=.28, coat=.35, sss=.2, var=.04)
defmat('noodle_glass', 'b48a5c', rough=.15, coat=.7, var=.1)
defmat('noodle_dark', '7c4726', rough=.24, coat=.5, var=.12)
defmat('noodle_red', 'd98a42', rough=.24, coat=.5, var=.12, spots=('b53a16', 7, .4, .3))

defmat('leaf', [(0, '5fa035'), (.12, '4a8f2b'), (1, '2f7a22')], rough=.42, coat=.15, var=.24, trans=.25)
defmat('leaf_dark', [(0, '57903b'), (.12, '27632a'), (1, '1d5423')], rough=.38, coat=.25, var=.25, trans=.15)
defmat('leaf_wilt', [(0, '3f7a34'), (1, '1f5325')], rough=.22, coat=.5, var=.3)
defmat('leaf_pale', [(0, 'e6edb4'), (.3, 'c4dc7f'), (1, '7fb542')], rough=.4, coat=.1, var=.16, trans=.25)
defmat('leaf_sage', [(0, 'a7b98b'), (1, '7e9869')], rough=.8, var=.15, trans=.1)
defmat('herb', '3d7f2c', rough=.5, var=.3)
defmat('dill', '4f8f34', rough=.5, var=.2)
defmat('rosemary', '4d6b41', rough=.55, var=.25)
defmat('kale', [(0, '6fa05a'), (.15, '2f6b34'), (1, '24552b')], rough=.5, var=.3, trans=.12)
defmat('cabbage', [(0, 'f1f4d4'), (1, 'b9d784')], rough=.35, coat=.2, var=.12, trans=.2)
defmat('cabbage_red', [(0, 'e9d3ea'), (.2, '9b3f86'), (1, '6f2464')], rough=.35, coat=.2, var=.2)
defmat('radic', [(0, 'f7e6e8'), (.3, 'b52a4b'), (1, '8c1436')], rough=.35, coat=.2, var=.2)

defmat('chicken', 'd59a5a', rough=.42, coat=.25, var=.16, spots=('7a3a16', 5.5, .5, .4), bump=(.35, 22))
defmat('chicken_skin', 'c87a2e', rough=.3, coat=.5, var=.14, spots=('6d2c0d', 6, .42, .3), bump=(.5, 26))
defmat('chicken_glaze', 'b04a17', rough=.18, coat=.9, var=.14, spots=('4f1507', 6, .45, .35), bump=(.3, 20))
defmat('chicken_red', 'd05a24', rough=.32, coat=.4, var=.14, spots=('7a200a', 6, .42, .3), bump=(.4, 24))
defmat('chicken_pale', 'eed4a6', rough=.4, coat=.3, sss=.15, var=.1, spots=('d9aa68', 5, .35, .4), bump=(.3, 22))
defmat('meat', '6e3a20', rough=.4, coat=.35, var=.2, spots=('3c1b0e', 7, .5, .3), bump=(.6, 24))
defmat('meat_glaze', '6b2a13', rough=.16, coat=.9, var=.18, spots=('32100a', 6, .5, .35), bump=(.4, 20))
defmat('meat_pale', 'c08b62', rough=.42, coat=.25, var=.14, spots=('87502c', 7, .42, .3), bump=(.5, 24))
defmat('mince', '7c452a', rough=.45, coat=.3, var=.3, bump=(.5, 40))
defmat('mince_pale', 'b57b53', rough=.45, coat=.25, var=.26, bump=(.5, 40))
defmat('steak', [(0, 'b8413f'), (.3, 'b04842'), (.55, 'a05a48'), (.75, '7c4630'), (.88, '4a2415'), (1, '2f150c')], rough=.34, coat=.35, sss=.1, var=.1, bump=(.3, 40))
defmat('lamb_pink', [(0, 'd06a66'), (.5, 'c06358'), (.8, '945641'), (1, '4a2413')], rough=.36, coat=.3, sss=.1, var=.1, bump=(.3, 40))
defmat('porkslice', [(0, 'efd2b4'), (.6, 'e3bd98'), (.85, 'b87445'), (1, '7a3a17')], rough=.4, coat=.3, sss=.1, var=.08, bump=(.3, 36))
defmat('charsiu', [(0, 'dc9c80'), (.55, 'cf7f62'), (.8, 'a32c1d'), (1, '6a120c')], rough=.22, coat=.8, var=.1, bump=(.25, 36))
defmat('duck', [(0, 'c4605a'), (.55, 'b25a4d'), (.72, 'e8c79a'), (.86, '9a4a1c'), (1, '6a2a0e')], rough=.28, coat=.5, sss=.1, var=.08)
defmat('belly', [(0, '9b4a2a'), (.18, 'e6b88f'), (.34, 'a4512f'), (.5, 'edc7a0'), (.66, '9b4526'), (.84, 'e0a878'), (1, '6d230d')], rough=.18, coat=.8, var=.1)
defmat('crackling', 'c57a30', rough=.28, coat=.5, var=.12, spots=('8a3f12', 9, .4, .25), bump=(1, 30))
defmat('ham', [(0, 'f2c7bd'), (.5, 'd77c76'), (1, 'b04a4a')], rough=.35, coat=.3, var=.16, trans=.15)
defmat('bacon', [(0, 'b5432e'), (.35, 'e6b08c'), (.55, 'a53a28'), (1, '7a2414')], rough=.3, coat=.4, var=.16)
defmat('sausage', '9a4f28', rough=.24, coat=.6, var=.12, spots=('5c2810', 5, .42, .35))
defmat('chorizo', [(0, 'd4482a'), (.7, 'b22f17'), (1, '7a190c')], rough=.26, coat=.6, var=.14, spots=('f0a07a', 22, .22, .1))
defmat('bone', 'efe3cd', rough=.5, var=.06)
defmat('prawn', [(0, 'f27a4a'), (.5, 'fbd3b8'), (1, 'f0663a')], rough=.28, coat=.5, sss=.25, var=.07)
defmat('prawn_tail', 'e2461f', rough=.25, coat=.6, var=.08)
defmat('salmon', [(0, 'f58a57'), (.5, 'f27a45'), (.8, 'fbc09c'), (1, 'f0824f')], rough=.32, coat=.4, sss=.2, var=.05)
defmat('salmon_glaze', [(0, 'c9541f'), (.5, 'b9481b'), (.8, 'e08a55'), (1, '8a2c0c')], rough=.14, coat=1, var=.05)
defmat('salmon_cured', [(0, 'f2713f'), (.5, 'ee6635'), (.8, 'f9b48e'), (1, 'ef6c3c')], rough=.2, coat=.6, sss=.2, var=.07)
defmat('whitefish', [(0, 'f7efe0'), (.6, 'f3e6cf'), (.85, 'e6c78f'), (1, 'cf9a52')], rough=.36, coat=.3, sss=.2, var=.05, bump=(.4, 16))
defmat('fishskin', [(0, 'c98f45'), (.35, 'dcb272'), (.7, 'b9a98c'), (1, '7d6a52')], rough=.3, coat=.6, metal=0, var=.1, spots=('7a4a1c', 7, .42, .35))
defmat('mackerel', [(0, 'c78c4e'), (.5, 'b67438'), (1, '7f4a20')], rough=.3, coat=.5, var=.1, spots=('d8b27a', 9, .35, .25))
defmat('tuna', [(0, 'c93a4c'), (.7, 'c2394a'), (.82, 'dcab98'), (1, 'b58b72')], rough=.28, coat=.4, sss=.15, var=.05)
defmat('mussel', [(0, '23283a'), (1, '10131f')], rough=.16, coat=.8, var=.14)
defmat('mussel_in', 'c9cdd8', rough=.2, coat=.6, var=.05)
defmat('mussel_meat', 'eda95a', rough=.3, coat=.5, var=.1)
defmat('clam', [(0, 'e9dcc4'), (.3, 'cdb692'), (.5, 'e6d6b9'), (.7, 'bfa47e'), (1, 'e9dcc4')], rough=.34, coat=.4, var=.12)
defmat('squid', 'e6b463', rough=.55, var=.1, spots=('c4822f', 10, .4, .3), bump=(.8, 40))
defmat('sardine', [(0, '9aa3a8'), (.5, 'd8c39c'), (1, '7b6a4e')], rough=.3, coat=.5, var=.12)
defmat('liver', 'b98a70', rough=.45, var=.05)

defmat('egg_white', 'fdfbf5', rough=.28, coat=.35, sss=.2, var=.02)
defmat('egg_crisp', [(0, 'fdfbf5'), (.72, 'fbf5e6'), (.9, 'dca85a'), (1, 'a8641f')], rough=.3, coat=.35, sss=.15, var=0)
defmat('yolk', 'f7a414', rough=.12, coat=.9, sss=.2, var=.06)
defmat('yolk_set', 'f6b22e', rough=.4, coat=.2, var=.06)
defmat('marbled', [(0, 'b88454'), (1, '8f5e34')], rough=.28, coat=.5, var=.03)
defmat('okono', 'd99a44', rough=.42, coat=.25, var=.1, spots=('8a4a18', 5, .5, .4)); defmat('omelette', 'f3c247', rough=.38, coat=.25, var=.08, spots=('d0862a', 6, .4, .35))
defmat('halloumi', 'f4e6bd', rough=.4, coat=.25, var=.06, spots=('b56f28', 6, .4, .28))
defmat('paneer', 'f5e7c4', rough=.42, coat=.25, var=.08, spots=('b8702a', 7, .4, .3))
defmat('feta', 'fbf8f0', rough=.6, sss=.25, var=.04, bump=(.6, 26))
defmat('mozz', 'fdfaf2', rough=.3, coat=.4, sss=.3, var=.03)
defmat('mozz_melt', 'fae9c0', rough=.24, coat=.5, sss=.2, var=.06, spots=('d08b32', 6, .36, .3))
defmat('parm', 'f3dda0', rough=.5, var=.08)
defmat('cheddar', 'f2a93a', rough=.4, coat=.2, var=.1)
defmat('blue', 'f3efdf', rough=.5, var=.04, spots=('4a6a86', 12, .3, .1))
defmat('cream', 'fdf8ee', rough=.24, coat=.45, sss=.2, var=0)
defmat('yog', 'fefcf6', rough=.28, coat=.35, sss=.2, var=0)
defmat('tofu', 'f4ead0', rough=.45, sss=.2, var=.05)
defmat('tofu_fried', 'dfa04a', rough=.5, coat=.15, var=.14, spots=('a45c1d', 7, .4, .3), bump=(.6, 30))
defmat('butter', 'f8dd82', rough=.3, coat=.4, sss=.2, var=0)

defmat('tomato', [(0, 'f29a4a'), (.12, 'ee7a3a'), (.36, 'dd3a22'), (.8, 'd42a16'), (1, 'c21a0a')], rough=.2, coat=.7, sss=.12, var=.12)
defmat('tomato_skin', 'd4260f', rough=.14, coat=.9, sss=.1, var=.14)
defmat('tomato_roast', 'b8260e', rough=.2, coat=.8, var=.2, spots=('4c1007', 7, .36, .25))
defmat('chilli', 'cf1f10', rough=.16, coat=.8, var=.12)
defmat('chilli_ring', [(0, 'f3d9a0'), (.35, 'e8512c'), (1, 'c41a0c')], rough=.2, coat=.7, var=.12)
defmat('chilli_green', [(0, 'dfe9a5'), (.35, '8dbb3f'), (1, '4c8f22')], rough=.2, coat=.7, var=.14)
defmat('chilli_dry', '7d160c', rough=.24, coat=.7, var=.2)
defmat('pepper_red', 'c9260f', rough=.2, coat=.8, var=.14, spots=('3a0f08', 6, .24, .2))
defmat('pepper_green', '5b8f2b', rough=.24, coat=.7, var=.14, spots=('23360f', 6, .3, .2))
defmat('pepper_yellow', 'efa41c', rough=.2, coat=.8, var=.12)
defmat('onion_pink', [(0, 'f6bccd'), (.5, 'ee8fb0'), (1, 'c93a78')], rough=.2, coat=.6, var=.14, trans=.2)
defmat('onion_red', [(0, 'f3e3ee'), (.6, 'dcaecb'), (1, '8d2f69')], rough=.25, coat=.5, var=.12, trans=.2)
defmat('onion_gold', [(0, 'd99a3c'), (1, 'a55f1a')], rough=.24, coat=.6, var=.26, trans=.1)
defmat('onion_crisp', [(0, 'a55a1c'), (1, '6b300d')], rough=.4, coat=.3, var=.34)
defmat('spring', [(0, '8fc04a'), (.5, 'b9db74'), (1, '4c9632')], rough=.35, coat=.3, var=.24)
defmat('spring_white', [(0, 'f4f6e0'), (1, 'd6e6ae')], rough=.35, coat=.3, var=.08)
defmat('leek', [(0, 'f0f2c8'), (.5, 'cfe08a'), (1, '86b04a')], rough=.3, coat=.4, var=.16)
defmat('garlic', 'ecd6a0', rough=.35, coat=.3, var=.1, spots=('c98f3d', 8, .3, .3))
defmat('lime', [(0, 'cfe07c'), (.3, 'b9d65a'), (.58, 'd6e795'), (.72, 'f3f6d6'), (.8, '5ea32a'), (1, '3f8a1d')], rough=.2, coat=.6, sss=.15, var=.05)
defmat('lemon', [(0, 'fbe27a'), (.3, 'f8d648'), (.58, 'fbe88e'), (.72, 'fdf8dc'), (.8, 'f8cb1c'), (1, 'f4bd0a')], rough=.22, coat=.6, sss=.15, var=.05)
defmat('orange', [(0, 'fbb04a'), (.3, 'f8952a'), (.58, 'fbb65a'), (.72, 'fdeccb'), (.8, 'f58a14'), (1, 'ee7808')], rough=.22, coat=.6, sss=.15, var=.05)
defmat('cucumber', [(0, 'dfeab4'), (.4, 'e9f2c6'), (.8, 'cfe39a'), (.88, '3f7d2a'), (1, '2f661f')], rough=.25, coat=.5, var=.06)
defmat('radish', [(0, 'fdfafa'), (.84, 'fdf2f4'), (.9, 'e0325c'), (1, 'd01f4d')], rough=.25, coat=.5, var=.05)
defmat('carrot', 'ef7a1c', rough=.32, coat=.4, var=.12, spots=('b8500e', 7, .25, .3))
defmat('potato', 'eec45c', rough=.4, coat=.25, var=.1, spots=('b87222', 6, .4, .35))
defmat('potato_boil', 'f2dc93', rough=.4, coat=.25, sss=.1, var=.08)
defmat('chip', 'eab64a', rough=.42, coat=.15, var=.12, spots=('b86f1d', 7, .36, .3))
defmat('squash', 'ec8a1f', rough=.35, coat=.35, var=.1, spots=('8f3f0c', 7, .3, .3))
defmat('brocc', '3f7a2a', rough=.6, var=.2, bump=(1, 46))
defmat('brocc_stem', '9cbf5c', rough=.4, coat=.2, var=.1)
defmat('cauli', 'f3e6c2', rough=.55, var=.08, spots=('a8662a', 6, .4, .3), bump=(1, 40))
defmat('greenbean', '5b9a30', rough=.28, coat=.5, var=.18)
defmat('asparagus', '6c9f3a', rough=.32, coat=.4, var=.12, spots=('4b6b2e', 9, .3, .2))
defmat('pea', '7dbb35', rough=.28, coat=.5, var=.14)
defmat('chickpea', 'e2b468', rough=.35, coat=.35, var=.12)
defmat('chickpea_roast', 'c0752a', rough=.45, coat=.2, var=.2, spots=('7a3a10', 8, .4, .3))
defmat('whitebean', 'f2e4c4', rough=.32, coat=.4, sss=.1, var=.07)
defmat('greenbeanbean', 'cddba0', rough=.32, coat=.4, var=.08)
defmat('kidney', '6e1a18', rough=.2, coat=.7, var=.16)
defmat('blackbean', '231a1c', rough=.18, coat=.7, var=.12)
defmat('borlotti', 'b0714d', rough=.3, coat=.5, var=.16)
defmat('lentil', '6b5836', rough=.35, coat=.35, var=.24)
defmat('lentil_dark', '3b3a2c', rough=.32, coat=.4, var=.24)
defmat('mush', [(0, 'f0dfc0'), (.55, 'dcbf92'), (.75, '9a6a3e'), (1, '6f4524')], rough=.34, coat=.4, var=.14)
defmat('mush_brown', 'a3662f', rough=.3, coat=.5, var=.2, spots=('5a2f12', 6, .4, .3))
defmat('aub', [(0, 'c99a56'), (.62, 'b57c3a'), (.8, '4a2038'), (1, '2b1130')], rough=.24, coat=.6, var=.1, spots=('6a3a14', 7, .34, .3))
defmat('aub_skin', '35163a', rough=.16, coat=.8, var=.08)
defmat('courg', [(0, 'e6ecae'), (.7, 'd3e08e'), (.85, '4f8a2c'), (1, '376b1f')], rough=.3, coat=.4, var=.08, spots=('9a6420', 7, .3, .28))
defmat('beet', '86103f', rough=.2, coat=.7, var=.16, spots=('5a0a2c', 5, .4, .4))
defmat('fennel', [(0, 'f5f8de'), (1, 'd3e4a6')], rough=.3, coat=.4, var=.08, trans=.15)
defmat('sprout', 'eef2dc', rough=.25, coat=.5, sss=.2, var=.05)
defmat('avocado', [(0, 'f0e58a'), (.6, 'cddb6a'), (.88, '87b53c'), (1, '2f4a1c')], rough=.32, coat=.3, var=.05)
defmat('corn', 'f7c52e', rough=.26, coat=.5, var=.1)
defmat('olive', '3a2430', rough=.16, coat=.8, var=.12)
defmat('olive_green', '8a9430', rough=.18, coat=.7, var=.12)
defmat('caper', '5f6b2c', rough=.35, coat=.3, var=.18)
defmat('celeriac', 'efe0b8', rough=.4, coat=.2, var=.07)
defmat('kimchi', [(0, 'f0b37a'), (.4, 'd8481c'), (1, 'b3260c')], rough=.18, coat=.8, var=.18, trans=.12)
defmat('nori', '16241c', rough=.35, coat=.4, var=.1)
defmat('pickle', [(0, 'c4cf6a'), (1, '7f9636')], rough=.2, coat=.7, var=.14)
defmat('ginger', 'f0cd86', rough=.35, coat=.3, var=.1)
defmat('coconut', 'fbf8f0', rough=.6, var=.05)

defmat('sesame', 'f2dfae', rough=.45, var=.12)
defmat('sesame_black', '1f1c1c', rough=.4, var=.1)
defmat('peanut', 'cf944c', rough=.5, var=.2)
defmat('almond', [(0, 'f3dfb4'), (1, 'd6a562')], rough=.5, var=.1)
defmat('walnut', 'a9713c', rough=.55, var=.18, bump=(1, 26))
defmat('pinenut', 'eac688', rough=.42, var=.12, spots=('b5762c', 9, .3, .3))
defmat('pistachio', '9bb04a', rough=.5, var=.26)
defmat('pom', 'b30d2c', rough=.12, coat=.9, sss=.25, var=.16)
defmat('crumb', 'c98a3c', rough=.6, var=.28)
defmat('spice', 'a3401a', rough=.8, var=.4)
defmat('peppercorn', '2a221d', rough=.6, var=.3)
defmat('salt', 'ffffff', rough=.3, var=.04)
defmat('chilliflake', 'b52410', rough=.4, coat=.2, var=.34)
defmat('raisin', '4a2418', rough=.35, coat=.4, var=.2, bump=(1, 24))
defmat('seedmix', '8a8a4a', rough=.5, var=.4)

defmat('flat', 'eccf98', rough=.62, var=.03, spots=('8a4d1d', 6.5, .3, .16), bump=(.35, 9))
defmat('crust', [(0, 'f2dfb4'), (.45, 'e5b768'), (.8, 'c57d2d'), (1, '9a5418')], rough=.5, coat=.1, var=.05, spots=('b56b22', 5, .3, .4), bump=(.3, 20))
defmat('bread_in', 'f6e6c0', rough=.7, var=.03, bump=(1, 26))
defmat('toast', [(0, 'f0cf8e'), (.7, 'd8a050'), (1, '8f5017')], rough=.6, var=.05, spots=('a8662a', 6, .35, .35), bump=(.9, 26))
defmat('rye', [(0, '8a5a34'), (1, '5a3418')], rough=.7, var=.05, spots=('c79a5e', 26, .2, .1), bump=(.9, 28))
defmat('pastry', 'dd9f47', rough=.36, coat=.35, var=.06, spots=('a85f1c', 4.5, .42, .4), bump=(.35, 14))
defmat('filo', 'd99a3e', rough=.38, coat=.3, var=.16, spots=('9a5316', 6, .36, .35))
defmat('fried', 'cf8a36', rough=.5, coat=.12, var=.12, spots=('94501a', 7, .4, .3), bump=(1, 30))
defmat('fried_dark', 'a9601f', rough=.48, coat=.15, var=.14, spots=('6a3210', 7, .42, .3), bump=(1, 28))
defmat('dough_white', 'f8eedb', rough=.34, coat=.35, sss=.2, var=.03)
defmat('dough_seared', [(0, 'c98430'), (.3, 'e8c07a'), (.55, 'f6e8cb'), (1, 'f8eedb')], rough=.32, coat=.4, sss=.12, var=.04)
defmat('ricepaper', 'f1efe6', rough=.12, coat=.8, sss=.3, var=.02, trans=.45)
defmat('cracker', 'd8a863', rough=.6, var=.12, spots=('8f5a24', 8, .35, .3), bump=(.7, 24))
defmat('tortilla', 'edbe59', rough=.55, var=.08, spots=('b87626', 7, .36, .3), bump=(.4, 18))
defmat('york', [(0, 'f0c870'), (.5, 'd6963a'), (1, '9c5518')], rough=.42, coat=.2, var=.08, bump=(.5, 12))

defmat('choc', '3a1c10', rough=.3, coat=.4, var=.08)
defmat('choc_matte', '4a2616', rough=.6, var=.1, spots=('341709', 7, .4, .4), bump=(.7, 24))
defmat('choc_gloss', '2c130a', rough=.1, coat=.9, var=.03)
defmat('cocoa', '5a3018', rough=.95, var=.05, spots=('43200f', 12, .4, .4), bump=(.7, 50))
defmat('mousse', '55301f', rough=.45, var=.02, bump=(.8, 22))
defmat('sponge', [(0, 'f4d586'), (.7, 'e6b04e'), (1, 'b8702a')], rough=.6, var=.04, bump=(.8, 30))
defmat('sponge_dark', [(0, '8a4c22'), (.7, '74391a'), (1, '4f220d')], rough=.5, coat=.1, var=.04, bump=(.8, 30))
defmat('caketop', 'd08f38', rough=.5, coat=.1, var=.04, spots=('9c5a1c', 4, .42, .5), bump=(.5, 22))
defmat('cookie', 'cf9048', rough=.6, var=.08, spots=('a5652a', 7, .4, .4), bump=(.9, 18))
defmat('burnt', [(0, 'f6e2ae'), (.55, 'e3b050'), (.8, '8f4a18'), (1, '3f1c0c')], rough=.4, coat=.25, var=0, spots=('30140a', 3.4, .3, .4))
defmat('cheesecake', 'f8ebc4', rough=.4, coat=.15, sss=.15, var=0, bump=(.2, 30))
defmat('caramel', 'b5601a', rough=.08, coat=1, var=.05)
defmat('caramel_dark', '7a2f0a', rough=.07, coat=1, var=0)
defmat('custard', 'f7d98a', rough=.2, coat=.6, sss=.2, var=0)
defmat('meringue', 'fdf9f1', rough=.55, sss=.2, var=.02)
defmat('icecream', 'fbf0d8', rough=.42, sss=.2, var=.02, bump=(.7, 16))
defmat('kulfi', 'f7cf74', rough=.4, coat=.2, sss=.2, var=.04, bump=(.5, 18))
defmat('berrysorbet', 'c23a68', rough=.42, coat=.1, sss=.2, var=.02, spots=('f3c9d6', 5, .4, .4), bump=(.6, 16))
defmat('coffee', '2a140b', rough=.05, coat=1, var=0)
defmat('blackberry', '2a1030', rough=.16, coat=.8, var=.16)
defmat('raspberry', 'c8203c', rough=.26, coat=.5, sss=.2, var=.14)
defmat('strawberry', [(0, 'f9d9cf'), (.35, 'ee6a55'), (.8, 'd8202a'), (1, 'c4121e')], rough=.2, coat=.7, sss=.15, var=.08)
defmat('cherry', '7a0a1e', rough=.1, coat=.9, var=.12)
defmat('mango', 'f8a51c', rough=.24, coat=.6, sss=.2, var=.06)
defmat('passion', 'f0a010', rough=.1, coat=1, sss=.2, var=.1)
defmat('passionseed', '1f1712', rough=.2, coat=.8, var=.05)
defmat('rhubarb', [(0, 'e8708a'), (.5, 'd83a5e'), (1, 'f0a5b0')], rough=.18, coat=.7, sss=.2, var=.14)
defmat('pear', '9c1f3c', rough=.16, coat=.8, sss=.2, var=.03, spots=('6e0f28', 3, .4, .5))
defmat('apple', [(0, 'f7e3a6'), (.7, 'eec76a'), (1, 'c43a24')], rough=.24, coat=.5, var=.1)
defmat('apple_cooked', 'c9702a', rough=.12, coat=.9, var=.12, spots=('83380f', 5, .4, .35))
defmat('banana', [(0, 'f8eec4'), (1, 'f0d98e')], rough=.4, var=.04)
defmat('popcorn', 'f6dfa4', rough=.4, coat=.3, var=.08, spots=('c47a22', 6, .42, .25))
defmat('date', '5c2d14', rough=.28, coat=.5, var=.14, bump=(1, 16))
defmat('sugar', 'fffdfa', rough=.8, var=0)
defmat('jam', 'a80f2c', rough=.1, coat=1, sss=.2, var=0)
defmat('syrup', 'c97818', rough=.06, coat=1, var=0)
defmat('gold', 'd9a441', rough=.3, metal=1, var=0)

# ================================================================== ingredients
ING = {}
def ing(name=None, r=.1, tilt=.18, sink=.0, follow=.8, soft=92):
    def deco(fn): ING[name or fn.__name__] = dict(fn=fn, r=r, tilt=tilt, sink=sink, follow=follow, soft=soft); return fn
    return deco
def U(rng, a, b): return float(rng.uniform(a, b))
def I(rng): return int(rng.integers(0, 9999))

def blob(m, r=.13, sx=1.25, sy=.95, sz=.7, amp=.22, sc=1.3, n=10):
    def f(rng): return [lump(ball(U(rng, .85, 1.15) * r, n, m, sx * U(rng, .85, 1.15), sy * U(rng, .85, 1.15), sz), amp, sc, I(rng))]
    return f
def chunk(m, r=.12, amp=.16, sz=.75, b=.5, n=8):
    def f(rng):
        a, c = r * U(rng, .8, 1.2), r * U(rng, .75, 1.1); return [lump(rbox(a, c, r * sz, r * b, n, m), amp, 1.6, I(rng))]
    return f
def bean(m, r=.052, L=1.5, bend=.3):
    def f(rng):
        s = r * U(rng, .9, 1.1); p = ball(s, 5, m, L, 1, .92); V = p[0]; V[:, 1] += bend * V[:, 0] ** 2 / s; return [p]
    return f
def bit(m, r=.022, n=2, sx=1.3, sy=1, sz=.7, amp=.3):
    def f(rng): return [lump(ball(r * U(rng, .6, 1.4), n, m, sx * U(rng, .7, 1.3), sy, sz), amp, 1.4, I(rng), 1)]
    return f

for n, m, r in [('chicken', 'chicken', .15), ('chicken_pale', 'chicken_pale', .14), ('chicken_red', 'chicken_red', .15), ('chicken_glaze', 'chicken_glaze', .13), ('beef', 'meat', .15),
                ('beef_glaze', 'meat_glaze', .15), ('lamb', 'meat', .14), ('pork', 'meat_pale', .13), ('monk', 'whitefish', .15)]:
    ing(n, r=r)(blob(m, r, 1.3, .92, .66, .34, 1.7, 12))
ing('friedchicken', r=.24)(blob('fried_dark', .23, 1.35, .95, .75, .3, 1.7, 14))
ing('friedbite', r=.15)(blob('fried', .14, 1.15, 1, .85, .3, 1.8, 12))
ing('koreanbite', r=.15)(blob('chicken_glaze', .15, 1.15, 1, .85, .32, 1.8, 12))
ing('bhaji', r=.2)(lambda rng: [lump(ball(.17, 16, 'fried_dark', 1.1, 1, .8), .55, 2.6, I(rng), 4)])
ing('falafel', r=.17)(lambda rng: [lump(ball(.155, 14, 'fried_dark', 1, 1, .72), .12, 3.2, I(rng), 4)])
ing('arancino', r=.2)(lambda rng: [lump(ball(.2, 16, 'fried', 1, 1, .95), .08, 4, I(rng), 4)])
ing('gougere', r=.17)(lambda rng: [lump(ball(.165, 14, 'pastry', 1, 1, .75), .22, 1.9, I(rng), 3)])
ing('scone', r=.2)(lambda rng: [lump(rbox(.19, .19, .12, .05, 12, 'york'), .1, 1.6, I(rng)), ])
ing('meatball', r=.15, tilt=.1)(lambda rng: [lump(ball(.145, 12, 'meat_glaze'), .14, 2.4, I(rng), 4)])
ing('meatball_pale', r=.14, tilt=.1)(lambda rng: [lump(ball(.14, 12, 'meat_pale'), .14, 2.4, I(rng), 4)])
ing('kofta', r=.2)(lambda rng: [lump(rbox(.27, .085, .08, .08, 12, 'meat'), .16, 2.2, I(rng), 4)])
def rnd(p, k=1.0):
    """Round a box off in plan: k=1 turns the square into a disc, .5 into something between."""
    V = p[0]; h = np.abs(V[:, :2]).max(0); u, v = (V[:, :2] / h).T; V[:, 0] = h[0] * u * np.sqrt(1 - k * v * v / 2); V[:, 1] = h[1] * v * np.sqrt(1 - k * u * u / 2); return p
ing('patty', r=.17)(lambda rng: [lump(rnd(rbox(.18, .18, .06, .055, 14, 'meat_glaze')), .1, 2.2, I(rng), 4)])
ing('fishcake', r=.17)(lambda rng: [lump(rnd(rbox(.18, .18, .055, .05, 14, 'fried')), .1, 2.2, I(rng), 4)])
ing('potatocake', r=.3)(lambda rng: [lump(rnd(rbox(.31, .31, .09, .07, 16, 'fried')), .12, 2.2, I(rng), 4)])
ing('mince', r=.04, tilt=.4)(bit('mince', .036, 3, 1.2, 1, .8, .4))
ing('mince_pale', r=.04, tilt=.4)(bit('mince_pale', .036, 3, 1.2, 1, .8, .4))

def thigh(m):
    def f(rng):
        p = ball(.3, 16, m, 1.18, .86, .5); V = p[0]; V[:, 1] *= 1 - .35 * V[:, 0] / .35; return [lump(p, .16, 1.5, I(rng))]
    return f
ing('thigh', r=.3, tilt=.08)(thigh('chicken_skin')); ing('thigh_glaze', r=.3, tilt=.08)(thigh('chicken_glaze')); ing('thigh_red', r=.3, tilt=.08)(thigh('chicken_red')); ing('thigh_pale', r=.3, tilt=.08)(thigh('chicken_pale'))
def drum(m):
    def f(rng):
        u = np.linspace(0, 1, 26); rad = .155 * np.sin(np.pi * np.clip(u * .92 + .06, 0, 1) ** .62) ** .8 + .03; rad[u > .82] = .034
        P = np.stack([u * .62 - .26, .03 * np.sin(u * 3), 0 * u], 1); b = tube(P[-6:] + [0, 0, 0], .034, 10, 'bone')
        return [lump(tube(P, rad, 20, m), .08, 1.4, I(rng)), b, ball(.05, 5, 'bone', .8, 1.2, 1) if False else xf(ball(.048, 5, 'bone', .8, 1.2, 1), None, 1, P[-1])]
    return f
ing('drum', r=.3, tilt=.08)(drum('chicken_skin')); ing('drum_glaze', r=.3, tilt=.08)(drum('chicken_glaze')); ing('drum_red', r=.3, tilt=.08)(drum('chicken_red')); ing('drum_pale', r=.3, tilt=.08)(drum('chicken_pale'))
@ing(r=.4, tilt=.05)
def ducklegs(rng): return [xf(p, None, 1.35) for p in drum('chicken_skin')(rng)]

def slab(L, W, H, mat, tfn, b=.03, amp=.05, n=14, taper=0):
    def f(rng):
        p = rbox(L * U(rng, .94, 1.06), W, H, b, n, mat); V = p[0]
        if taper: V[:, 1] *= 1 - taper * (V[:, 0] / L)
        t = tfn(V / [L, W, H]); p[3] = np.clip(t, 0, 1); return [lump(p, amp, 1.4, I(rng))]
    return f
edge = lambda P: np.maximum(np.abs(P[:, 0]), np.abs(P[:, 1]))        # crust round the outside of a slice lying flat
ing('steakslice', r=.18, tilt=.12)(slab(.27, .1, .035, 'steak', lambda P: .92 * edge(P) ** 3.2 + .06, .03))
ing('lambslice', r=.18, tilt=.12)(slab(.2, .13, .035, 'lamb_pink', lambda P: .92 * edge(P) ** 3.2 + .06, .03))
ing('porkslice', r=.2, tilt=.1)(slab(.26, .13, .035, 'porkslice', lambda P: edge(P) ** 4, .03))
ing('charsiu', r=.18, tilt=.12)(slab(.19, .13, .035, 'charsiu', lambda P: edge(P) ** 3, .03))
ing('duckslice', r=.18, tilt=.12)(slab(.23, .1, .035, 'duck', lambda P: np.where(P[:, 1] > .1, .5 + .5 * np.clip(P[:, 1], 0, 1), .3 * np.abs(P[:, 0])), .03))
ing('chickenslice', r=.18, tilt=.12)(slab(.23, .11, .04, 'porkslice', lambda P: edge(P) ** 4, .035))
ing('tuna', r=.18, tilt=.12)(slab(.22, .11, .035, 'tuna', lambda P: edge(P) ** 2.2, .02))
ing('schnitzel', r=.6, tilt=.02)(lambda rng: [lump(rnd(rbox(.62, .46, .05, .045, 28, 'fried'), .7), .15, 1.5, I(rng), 4)])
ing('tonkatsu', r=.2, tilt=.1)(lambda rng: [lump(rbox(.085, .3, .07, .03, 10, 'fried'), .05, 2, I(rng)), xf(rbox(.004, .27, .05, .004, 6, 'chicken_pale'), None, 1, (.084, 0, 0))])
ing('steak', r=.5, tilt=.02)(lambda rng: [lump(rnd(rbox(.58, .36, .085, .07, 24, 'meat'), .6), .12, 1.2, I(rng))])
ing('belly', r=.15, tilt=.1)(lambda rng: [with_t(lump(rbox(.12, .11, .115, .03, 9, 'belly'), .07, 1.6, I(rng)), lambda V: V[:, 2] / .24 + .5)])
ing('porkchop', r=.4, tilt=.04)(lambda rng: [lump(rnd(rbox(.4, .3, .08, .065, 20, 'chicken_skin'), .85), .16, 1.1, I(rng)), xf(rbox(.2, .035, .05, .03, 8, 'bone'), rotz(.5), 1, (.42, .2, 0))])
ing('ribs', r=.3, tilt=.06)(lambda rng: [lump(rbox(.26, .16, .12, .07, 14, 'meat_glaze'), .2, 1.4, I(rng)), xf(rbox(.36, .05, .035, .03, 8, 'bone'), None, 1, (.03, 0, -.08))])
def chop(rng):
    P = np.stack([np.linspace(.1, .62, 12), .1 * np.sin(np.linspace(0, 1.4, 12)), 0 * np.linspace(0, 1, 12)], 1)
    b = rbox(.22, .19, .07, .05, 16, 'lamb_pink'); e = np.maximum(edge(b[0] / [.22, .19, 1]) ** 5, .0); b[3] = np.clip(np.maximum(e, .74 + .3 * fbm(b[0], 9, 3, I(rng))), 0, 1); rnd(b, .95)
    return [lump(b, .12, 1.3, I(rng)), tube(P, np.linspace(.04, .028, 12), 9, 'bone')]
ing('lambchop', r=.35, tilt=.08)(chop)
ing('shank', r=.5, tilt=.02)(lambda rng: [lump(ball(.45, 20, 'meat_glaze', 1.2, .85, .6), .24, 1.6, I(rng), 4), xf(tube([[0, 0, 0], [.2, 0, .02], [.4, 0, .03]], [.06, .05, .065], 12, 'bone'), None, 1, (.45, 0, 0))])
ing('ossobuco', r=.36, tilt=.03)(lambda rng: [lump(rnd(rbox(.38, .34, .1, .07, 20, 'meat_glaze'), .9), .16, 1.4, I(rng), 4), xf(lathe([(.075, .12), (.12, .12), (.12, -.1)], 24, 'bone'), None, 1, (.04, .02, .01)), xf(ball(.075, 6, 'cream', 1, 1, .4), None, 1, (.04, .02, .1))])
ing('joint', r=.6, tilt=.0)(lambda rng: [lump(ball(.6, 26, 'meat', 1.12, .76, .62), .16, 1.5, I(rng), 4)])
ing('porchetta', r=.36, tilt=.04)(lambda rng: [_swirl(rng)])
def _swirl(rng):
    p = lathe(np.vstack([np.stack([np.linspace(.36, 0.001, 40), np.full(40, .06)], 1)]), 72, 'belly'); V = p[0]
    a = np.arctan2(V[:, 1], V[:, 0]); r = np.hypot(V[:, 0], V[:, 1]); p[3] = np.where(r > .33, 1, ((r / .36 * 2.4 + a / TAU) % 1) * .9); q = lump(p, .03, 2, I(rng))
    s = lathe([(.36, .06), (.385, 0), (.36, -.06)], 72, 'crackling'); q[0] = np.vstack([q[0], s[0]]); n = len(p[0]); q[1] = np.vstack([q[1], s[1] + n]); q[3] = np.concatenate([q[3], np.full(len(s[0]), 1)]); return q

def _none(): pass
def sliceround(m, r=.12, h=.018, n=36, rim=1.0):
    def f(rng):
        s = r * U(rng, .88, 1.1); return [lathe([(.0005, h), (s * .3, h), (s * .6, h), (s * .84, h), (s * .95, h * .9), (s, h * .3), (s, -h * .3), (s * .95, -h * .9), (s * .5, -h), (.0005, -h)], n, m, t=[0, .3, .6, .84, .92, 1, 1, .9, .5, 0])]
    return f
ing('chorizo', r=.1, tilt=.25)(sliceround('chorizo', .095, .022)); ing('cucumber', r=.12, tilt=.25)(sliceround('cucumber', .125, .016)); ing('radish', r=.09, tilt=.3)(sliceround('radish', .085, .01))
ing('courgette', r=.13, tilt=.2)(sliceround('courg', .13, .024)); ing('aubergine', r=.2, tilt=.15)(sliceround('aub', .2, .035)); ing('lemonslice', r=.15, tilt=.2)(sliceround('lemon', .15, .018)); ing('orangeslice', r=.18, tilt=.15)(sliceround('orange', .18, .02))
ing('limeslice', r=.12, tilt=.2)(sliceround('lime', .12, .016)); ing('tomatoslice', r=.17, tilt=.15)(sliceround('tomato', .17, .025)); ing('beetslice', r=.14, tilt=.2)(sliceround('beet', .14, .02)); ing('blackpud', r=.12, tilt=.15)(sliceround('choc_matte', .12, .035))
ing('carrot', r=.08, tilt=.4)(sliceround('carrot', .075, .024, 20)); ing('sausageslice', r=.09, tilt=.3)(sliceround('sausage', .085, .03, 24)); ing('banana', r=.1, tilt=.2)(sliceround('banana', .1, .05, 24)); ing('potatoslice', r=.13, tilt=.15)(sliceround('potato', .14, .022)); ing('leek', r=.08, tilt=.3)(sliceround('leek', .075, .03, 20))

@ing(r=.13, tilt=.2, sink=.01)
def prawn(rng):
    u = np.linspace(0, 1, 40); a = -.5 + u * 4.0; R = .105; P = np.stack([R * np.cos(a) * (1 + .1 * u), R * np.sin(a), 0 * u], 1)
    rad = (.058 * (1 - u) ** .45 + .012) * (1 + .09 * np.abs(np.sin(u * 20))); b = tube(P, rad, 14, 'prawn'); b[3] = np.clip(np.append(np.repeat(.5 + .5 * np.sin(u * 40), 14), [0, 0]), 0, 1)
    e = P[-1]; d = P[-1] - P[-3]; ang = math.atan2(d[1], d[0]); tails = [xf(leaf(.12, .06, .2, .1, 6, 5, 'prawn_tail'), rotz(ang + s), 1, e) for s in (-.35, .35)]
    return [b] + tails
def bakedfish(m, L=.42, W=.2, H=.085, skin=None):
    def f(rng):
        p = rbox(L, W, H, .07, 20, m); V = rnd(p, .35)[0]; V[:, 1] *= 1 - .22 * (V[:, 0] / L); V[:, 2] *= 1 - .22 * (V[:, 0] / L)
        w = np.abs(V[:, 0] / L * 1.0 + .55 * np.abs(V[:, 1]) / W); p[3] = np.clip(.5 + .5 * np.sin(w * 30), 0, 1) * .85 if m.startswith('salmon') else np.clip(.5 * (fbm(V, 7, 3, I(rng)) + 1) * .75 + .25 * (V[:, 2] > H * .7), 0, 1)
        out = [lump(p, .05, 1.8, I(rng))]
        if skin: q = rnd(rbox(L * .99, W * .98, .012, .01, 16, skin), .35); q[0][:, 1] *= 1 - .22 * (q[0][:, 0] / L); q[3] = np.clip(np.abs(q[0][:, 1]) / W, 0, 1); q[0][:, 2] += H * (1 - .22 * q[0][:, 0] / L) + .004; out.append(q)
        return out
    return f
ing('salmon', r=.4, tilt=.03)(bakedfish('salmon')); ing('salmon_glaze', r=.4, tilt=.03)(bakedfish('salmon_glaze')); ing('fish', r=.4, tilt=.03)(bakedfish('whitefish')); defmat('solefry', [(0, 'f3dca8'), (.5, 'e6b864'), (1, 'c98a34')], rough=.34, coat=.5, sss=.1, var=.08, spots=('b06f24', 6, .4, .4)); ing('sole', r=.4, tilt=.02)(bakedfish('solefry', .52, .19, .045)); ing('fish_skin', r=.4, tilt=.03)(bakedfish('whitefish', skin='fishskin'))
ing('fishchunk', r=.16)(lambda rng: [xf(p, None, .42) for p in bakedfish('whitefish', .36, .28, .16)(rng)]); ing('salmonchunk', r=.16)(lambda rng: [xf(p, None, .42) for p in bakedfish('salmon', .36, .28, .16)(rng)])
@ing(r=.9, tilt=0)
def wholefish(rng):
    u = np.linspace(0, 1, 50); w = .27 * np.sin(np.pi * np.clip(u * .93 + .03, 0, 1) ** .72) ** .75 + .02; P = np.stack([u * 1.66 - .86, .03 * np.sin(u * 3), 0 * u], 1)
    b = tube(P, w, 26, 'fishskin', flat=.45, t='round'); s = 26; th = TAU * np.arange(s) / s; b[3] = np.append(np.tile(np.abs(np.cos(th)), 50), [0, 0])
    tail = [xf(leaf(.32, .2, .05, 0, 8, 5, 'fishskin'), rotz(k), 1, P[-1] - [.04, 0, 0]) for k in (-.5, .5)]
    eye = [xf(ball(.03, 5, 'egg_white', 1, 1, .5), None, 1, (-.7, .06, .085)), xf(ball(.017, 4, 'peppercorn'), None, 1, (-.7, .06, .1))]
    cuts = [xf(rbox(.012, .13, .012, .01, 6, 'whitefish'), rotz(-.35), 1, (x, 0, .118)) for x in (-.3, -.08, .14)]
    return [b] + tail + eye + cuts
ing('mackerel', r=.3, tilt=.08)(lambda rng: [with_t(lump(ball(.3, 16, 'mackerel', 1.25, .5, .2), .12, 1.5, I(rng)), lambda V: np.abs(V[:, 1]) * 6)]); ing('mackflake', r=.12, tilt=.3)(lambda rng: [with_t(lump(ball(.11, 9, 'mackerel', 1.3, .8, .35), .3, 1.5, I(rng)), lambda V: np.abs(V[:, 1]) * 8)])
ing('sardine', r=.25, tilt=.1)(lambda rng: [with_t(lump(ball(.24, 14, 'sardine', 1.3, .3, .2), .06, 1.5, I(rng)), lambda V: V[:, 2] * 8 + .5)])
def shell(m, inner, L=.17, W=.1, meat=True):
    def f(rng):
        out = []; 
        for sgn, op in ((1, U(rng, .7, 1.15)), (-1, 0)):
            n = 14; u = np.linspace(0, 1, n); v = np.linspace(-1, 1, 11); UU, VV = np.meshgrid(u, v, indexing='ij'); w = np.sin(np.pi * u ** .62) ** .7 * W + .002
            X = UU * L * 2 - L * .1; Y = VV * w[:, None]; Z = .075 * np.sqrt(np.clip(1 - VV ** 2, 0, 1)) * np.sin(np.pi * u ** .7)[:, None]
            for mm, off in ((m, 0), (inner, -.008)):
                V = np.stack([X, Y, (Z + off) * sgn], 2).reshape(-1, 3); V = V @ roty(-op).T if sgn > 0 else V; out.append(part(V, grid_faces(n, 11), t=np.clip(UU.ravel(), 0, 1), mat=mm))
        if meat: out.append(xf(lump(ball(L * .3, 7, 'mussel_meat', 1.5, .9, .5), .2, 1.5, I(rng)), None, 1, (L * .95, 0, .0)))
        return out
    return f
ing('mussel', r=.17, tilt=.4)(shell('mussel', 'mussel_in')); ing('clam', r=.14, tilt=.35)(shell('clam', 'bone', .115, .12))
ing('squid', r=.1, tilt=.4)(lambda rng: [lump(xf(tube(np.stack([.1 * np.cos(np.linspace(0, TAU, 28)), .1 * np.sin(np.linspace(0, TAU, 28)), 0 * np.linspace(0, 1, 28)], 1), .035, 9, 'squid', flat=1.2), None, U(rng, .7, 1.1)), .12, 2, I(rng))])

@ing(r=.3, tilt=.03, follow=.4)
def friedegg(rng):
    th = np.linspace(0, TAU, 72, endpoint=False); k = np.linspace(0.001, 1, 14); s = I(rng); R = .34 * (1 + .09 * np.sin(th * 3 + s) + .05 * np.sin(th * 7 + s * 2) + .02 * np.sin(th * 17)); X = (k[:, None] * R * np.cos(th)).ravel(); Y = (k[:, None] * R * np.sin(th)).ravel()
    Z = np.repeat(.035 * (1 - k ** 3), 72) + .012 * np.sin(X * 26) * np.cos(Y * 24) * np.repeat(k, 72)
    return [part(np.stack([X, Y, Z], 1), grid_faces(14, 72, wrap_v=True), t=np.repeat(k, 72), mat='egg_crisp'), xf(ball(.125, 12, 'yolk', 1, 1, .62), None, 1, (.02, .01, .045))]
def halfegg(white, yolk='yolk', r=.17):
    def f(rng):
        b = ball(r, 14, white, 1.28, 1, 1); V = b[0]; V[:, 2] = np.minimum(V[:, 2], 0); fl = lathe(np.stack([np.linspace(r, .0005, 6), np.full(6, .002)], 1), 40, 'egg_white'); fl[0][:, 0] *= 1.28
        return [b, fl, xf(ball(r * .56, 10, yolk, 1.08, 1, .28), None, 1, (r * .06, 0, .002))]
    return f
ing('egg', r=.2, tilt=.12)(halfegg('egg_white')); ing('egg_set', r=.2, tilt=.12)(halfegg('egg_white', 'yolk_set')); ing('egg_soy', r=.2, tilt=.1)(halfegg('marbled'))
ing('devilled', r=.2, tilt=.05)(lambda rng: halfegg('egg_white', 'yolk_set')(rng) + [xf(_swirlcone(.105, .1, 'yolk_set'), None, 1, (0, 0, .0))]); ing('poached', r=.2, tilt=.06)(lambda rng: [lump(ball(.2, 16, 'egg_white', 1.1, 1, .6), .16, 1.4, I(rng)), xf(ball(.09, 9, 'yolk', 1, 1, .5), None, 1, (.02, -.02, .095))])
ing('scotch', r=.28, tilt=.04)(lambda rng: [_half(lump(ball(.27, 20, 'fried'), .05, 4, I(rng), 4)), lathe(np.stack([np.linspace(.262, .185, 5), np.full(5, .003)], 1), 48, 'meat_pale'), lathe(np.stack([np.linspace(.187, .1, 5), np.full(5, .005)], 1), 48, 'egg_white'), xf(ball(.115, 12, 'yolk', 1, 1, .3), None, 1, (0, 0, 0))])
def _half(p): p[0][:, 2] = np.minimum(p[0][:, 2], 0); return p
def _swirlcone(r, h, m, turns=5, seg=60, rings=26):
    k = np.linspace(0, 1, rings); th = np.linspace(0, TAU, seg, endpoint=False); K, T = np.meshgrid(k, th, indexing='ij')
    R = r * (1 - K) ** .8 * (1 + .16 * np.cos(T * turns + K * 5)); R = np.maximum(R, .0008); return part(np.stack([R * np.cos(T), R * np.sin(T), h * K ** .9], 2).reshape(-1, 3), grid_faces(rings, seg, wrap_v=True), t=K.ravel(), mat=m)

for n, m, r, s in [('paneer', 'paneer', .11, .8), ('tofu', 'tofu', .1, .9), ('tofu_fried', 'tofu_fried', .1, .85), ('feta', 'feta', .07, .8), ('blue', 'blue', .06, .8), ('potato', 'potato', .12, .8), ('potato_boil', 'potato_boil', .12, .8), ('squash', 'squash', .11, .8), ('beet', 'beet', .11, .8), ('carrotchunk', 'carrot', .1, .8), ('bacon', 'bacon', .055, .7), ('celeriac', 'celeriac', .07, .7), ('brownbread', 'toast', .1, .9), ('fetablock', 'feta', .1, .9)]:
    ing(n, r=r * 1.1, tilt=.35)(chunk(m, r, .1, s, .22, 7))
ing('newpotato', r=.14, tilt=.2)(blob('potato', .13, 1.2, 1, .85, .1, 1.2, 10)); ing('newpotato_boil', r=.14, tilt=.2)(blob('potato_boil', .13, 1.2, 1, .85, .1, 1.2, 10))
ing('halloumi', r=.2, tilt=.12)(lambda rng: [rbox(.21, .12, .035, .02, 10, 'halloumi')]); ing('mozz', r=.15, tilt=.1)(blob('mozz', .13, 1.2, 1, .55, .3, 1.3, 12)); ing('burrata', r=.3, tilt=0)(blob('mozz', .28, 1, 1, .7, .12, 1.3, 16)); ing('mozz_melt', r=.18, tilt=.05)(blob('mozz_melt', .17, 1.2, 1, .25, .35, 1.5, 12))
ing('parm', r=.1, tilt=.5)(lambda rng: [leaf(U(rng, .14, .26), U(rng, .06, .11), U(rng, -.9, .9), .1, 8, 4, 'parm', .5)]); ing('parmgrate', r=.03, tilt=.6)(lambda rng: [rbox(.03 * U(rng, .6, 1.5), .006, .004, .003, 2, 'parm')]); ing('cheddar', r=.05, tilt=.6)(lambda rng: [rbox(.07 * U(rng, .6, 1.4), .011, .01, .006, 2, 'cheddar')])
ing('ricotta', r=.16, tilt=.05)(blob('yog', .13, 1.2, 1, .5, .35, 1.6, 12)); ing('butter', r=.1, tilt=.1)(lambda rng: [rbox(.1, .08, .035, .02, 7, 'butter')])
ing('yog', r=.2, tilt=.03)(blob('yog', .19, 1.15, 1, .36, .22, 1.2, 14)); ing('cream', r=.2, tilt=.03)(lambda rng: [_quenelle(rng, 'cream')]); ing('quenelle', r=.2, tilt=.03)(lambda rng: [_quenelle(rng, 'yog')]); ing('icecream', r=.27, tilt=.02)(lambda rng: [lump(ball(.27, 20, 'icecream', 1, 1, .92), .13, 2.4, I(rng), 4)]); ing('kulfi', r=.2, tilt=.04)(lambda rng: [_kulfi(rng)]); ing('berryscoop', r=.27, tilt=.02)(lambda rng: [lump(ball(.27, 20, 'berrysorbet', 1, 1, .9), .13, 2.4, I(rng), 4)])
def _quenelle(rng, m): p = ball(.17, 16, m, 1.55, .8, .62); V = p[0]; V[:, 2] += .018 * np.sin(V[:, 1] * 34 + V[:, 0] * 5); return lump(p, .05, 1.2, I(rng))
def _kulfi(rng): return lathe(smooth_prof([(.0005, .5), (.1, .49), (.125, .44), (.17, .06), (.165, 0), (.0005, 0)]), 40, 'kulfi')

@ing(r=.12, tilt=.2)
def tomato(rng):
    r = .12 * U(rng, .85, 1.1); b = ball(r, 10, 'tomato_skin'); b[0][:, 2] = np.minimum(b[0][:, 2], 0); k = np.linspace(1, .001, 14); f = lathe(np.stack([k * r, np.full(14, .004)], 1), 54, 'tomato'); a = np.arctan2(f[0][:, 1], f[0][:, 0]); q = np.hypot(f[0][:, 0], f[0][:, 1]) / r; ch = (np.abs(np.sin(a * 1.5)) > .34) & (q > .22) & (q < .8); f[0][:, 2] -= .012 * ch; f[3] = np.where(q > .88, .95, np.where(ch, .02, .36)); return [b, f]
ing('cherrytom', r=.11, tilt=.1)(lambda rng: [ball(.115 * U(rng, .85, 1.1), 10, 'tomato_skin', 1, 1, .94), xf(lobed(5, .7, .05, 1, 4, 30, 'herb'), None, 1, (-.04, 0, .1))]); ing('tomroast', r=.12, tilt=.15)(blob('tomato_roast', .115, 1.05, 1, .7, .2, 1.6, 10)); ing('tomchunk', r=.09, tilt=.4)(chunk('tomato_skin', .08, .2, .7, .5, 6))
def ringof(m, R=.05, w=.016, h=.018, t=(0, .4, 1)):
    def f(rng):
        s = U(rng, .7, 1.2); return [lathe([((R - w) * s, -h), ((R - w) * s, h), (R * s, h * .9), (R * s, -h * .9)], 18, m, t=[t[0], t[1], t[2], t[2]])]
    return f
ing('chilli', r=.05, tilt=.4)(ringof('chilli_ring', .05, .02, .012)); ing('chilli_green', r=.05, tilt=.4)(ringof('chilli_green', .045, .018, .012)); ing('spring', r=.04, tilt=.6)(ringof('spring', .034, .011, .02)); ing('spring_white', r=.04, tilt=.6)(ringof('spring_white', .034, .012, .02)); ing('chives', r=.02, tilt=.8)(ringof('herb', .013, .005, .022)); ing('olive', r=.06, tilt=.4)(lambda rng: [ball(.058, 7, 'olive', 1.25, 1, 1)]); ing('olive_green', r=.06, tilt=.4)(lambda rng: [ball(.058, 7, 'olive_green', 1.25, 1, 1)]); ing('oliverings', r=.05, tilt=.4)(ringof('olive', .05, .022, .02))
ing('springlong', r=.1, tilt=.3)(lambda rng: [tube(np.stack([np.linspace(-.12, .12, 10), .03 * np.sin(np.linspace(0, 3, 10) + U(rng, 0, 6)), .02 * np.sin(np.linspace(0, 3, 10))], 1), .018, 7, 'spring', flat=.5)]); ing('springcurl', r=.1, tilt=.5)(lambda rng: [tube(np.stack([.09 * np.cos(np.linspace(0, U(rng, 3, 7), 20)), .07 * np.sin(np.linspace(0, U(rng, 3, 7), 20)), np.linspace(0, .05, 20)], 1), .01, 5, 'spring', flat=.4)])
def onionring(m, R=.12, w=.007, h=.02, arc=None):
    def f(rng):
        r = R * U(rng, .45, 1.15); a = arc or U(rng, 2.6, TAU); th = np.linspace(0, a, 26); P = np.stack([r * np.cos(th), r * .82 * np.sin(th), .02 * np.sin(th * 2 + U(rng, 0, 6))], 1); n = 4
        return [tube(P, w * 1.6, 7, m, flat=h / w / 2, t='round')]
    return f
ing('onion_pink', r=.13, tilt=.4)(onionring('onion_pink')); ing('onion_red', r=.13, tilt=.35)(onionring('onion_red')); ing('onion_gold', r=.1, tilt=.4)(onionring('onion_gold', .1)); ing('onion_crisp', r=.08, tilt=.5)(onionring('onion_crisp', .085)); ing('shallot', r=.07, tilt=.4)(onionring('onion_red', .07)); ing('onion_wedge', r=.13, tilt=.3)(lambda rng: [lump(xf(ball(.12, 10, 'onion_gold', 1.35, .6, .6), None, 1), .1, 2, I(rng))])
def curl(m, R=.12, w=.03, L=2.6): 
    def f(rng): a = U(rng, .5, 1) * L; th = np.linspace(0, a, 18); r = R * U(rng, .8, 1.4); return [tube(np.stack([r * np.cos(th), r * np.sin(th), .02 * np.sin(th * 3)], 1), w, 7, m, flat=.35)]
    return f
ing('pepper_red', r=.12, tilt=.3)(curl('pepper_red', .16, .04, 1.9)); ing('pepper_green', r=.12, tilt=.3)(curl('pepper_green', .16, .04, 1.9)); ing('pepper_yellow', r=.12, tilt=.3)(curl('pepper_yellow', .16, .04, 1.9)); ing('chillistrip', r=.09, tilt=.4)(curl('chilli', .12, .013, 1.2)); ing('fennel', r=.12, tilt=.4)(curl('fennel', .15, .025, 2.4)); ing('cabbage', r=.1, tilt=.5)(curl('cabbage', .16, .014, 2.2)); ing('cabbage_red', r=.1, tilt=.5)(curl('cabbage_red', .16, .014, 2.2)); ing('noodlecrisp', r=.1, tilt=.6)(curl('chip', .13, .014, 3.5))
ing('padron', r=.2, tilt=.15)(lambda rng: [lump(tube(np.stack([np.linspace(-.2, .16, 20), .04 * np.sin(np.linspace(0, 3, 20) + U(rng, 0, 6)), 0 * np.linspace(0, 1, 20)], 1), .075 * np.sin(np.pi * np.linspace(.08, .94, 20) ** 1.5) ** .6 + .008, 14, 'pepper_green'), .16, 2.2, I(rng)), tube([[.15, 0, 0], [.2, .01, .01], [.26, .03, .03]], .014, 7, 'herb')])
ing('bellpepper', r=.35, tilt=.04)(lambda rng: [lump(ball(.33, 20, 'pepper_red', 1.25, .85, .55), .16, 1.4, I(rng))]); ing('greenpepper', r=.35, tilt=.04)(lambda rng: [lump(ball(.33, 20, 'pepper_green', 1.4, .75, .5), .16, 1.4, I(rng))]); ing('drychilli', r=.16, tilt=.2)(lambda rng: [tube(np.stack([np.linspace(-.16, .16, 16), .04 * np.sin(np.linspace(0, 3, 16)), 0 * np.linspace(0, 1, 16)], 1), .03 * np.sin(np.pi * np.linspace(.12, .97, 16)) ** .6 + .004, 9, 'chilli_dry')]); ing('birdseye', r=.1, tilt=.3)(lambda rng: [tube(np.stack([np.linspace(-.11, .11, 14), .02 * np.sin(np.linspace(0, 3, 14)), 0 * np.linspace(0, 1, 14)], 1), .021 * np.sin(np.pi * np.linspace(.15, .97, 14)) ** .6 + .003, 9, 'chilli'), tube([[-.1, 0, 0], [-.15, .01, .01]], .007, 6, 'herb')])

def wedge(m, r=.2, a=.62):
    def f(rng):
        th = np.linspace(-a, a, 14); u = np.linspace(-1, 1, 17); w = np.sqrt(np.clip(1 - u ** 2, 0, 1)); out = []
        TT, UU = np.meshgrid(th, u, indexing='ij'); W = np.sqrt(np.clip(1 - UU ** 2, 0, 1)) * r * .82; V = np.stack([UU * r, W * np.sin(TT), W * np.cos(TT) * -1], 2).reshape(-1, 3); out.append(part(V, grid_faces(14, 17), t=np.full(len(V), .95), mat=m))
        k = np.linspace(0, 1, 9); KK, U2 = np.meshgrid(k, u, indexing='ij'); W2 = np.sqrt(np.clip(1 - U2 ** 2, 0, 1)) * r * .82 * KK
        for s in (-a, a): V = np.stack([U2 * r, W2 * math.sin(s), -W2 * math.cos(s)], 2).reshape(-1, 3); rad = np.hypot(V[:, 0], np.hypot(V[:, 1], V[:, 2]) / .82) / r; t = np.where(rad > .93, .8, np.where(rad > .84, .7, .25 + .18 * np.sin(np.arctan2(KK.ravel() * w.repeat(1)[np.tile(np.arange(17), 9)], V[:, 0] / r) * 14))); out.append(part(V, grid_faces(9, 17), t=t, mat=m))
        M = rotx(U(rng, 1.9, 2.4) * (1 if rng.random() > .5 else -1)); return [xf(p, M) for p in out]
    return f
ing('lime', r=.18, tilt=.1, follow=.4)(wedge('lime', .18)); ing('lemon', r=.2, tilt=.1, follow=.4)(wedge('lemon', .21)); ing('orange', r=.22, tilt=.1, follow=.4)(wedge('orange', .24))
def halfcit(m, r=.21):
    def f(rng):
        b = ball(r, 14, m, 1, 1, .95); b[0][:, 2] = np.minimum(b[0][:, 2], 0); b[3][:] = .95; k = np.linspace(1, .001, 22); fl = lathe(np.stack([k * r, np.full(22, .002)], 1), 60, m); a = np.arctan2(fl[0][:, 1], fl[0][:, 0]); q = np.hypot(fl[0][:, 0], fl[0][:, 1]) / r; seg = np.abs(np.sin(a * 5)); fl[3] = np.where(q > .95, .85, np.where((q > .86) | (seg < .13) | (q < .07), .7, .15 + .25 * seg)); return [b, fl]
    return f
ing('lemonhalf', r=.22, tilt=.08)(halfcit('lemon')); ing('limehalf', r=.17, tilt=.08)(halfcit('lime', .17)); ing('orangehalf', r=.27, tilt=.05)(halfcit('orange', .27))
ing('beanspear', r=.2, tilt=.15)(lambda rng: [tube(np.stack([np.linspace(-.22, .22, 14), .04 * np.sin(np.linspace(0, 3, 14)) * U(rng, -1, 1), 0 * np.linspace(0, 1, 14)], 1), .026, 9, 'greenbean')]); ing('greenbean', r=.1, tilt=.3)(lambda rng: [tube(np.stack([np.linspace(-.1, .1, 8), .01 * np.sin(np.linspace(0, 3, 8)), 0 * np.linspace(0, 1, 8)], 1), .026, 9, 'greenbean')])
def spear(rng):
    n = 22; x = np.linspace(-.42, .42, n); P = np.stack([x, .03 * np.sin(x * 4 + U(rng, 0, 6)), 0 * x], 1); r = np.full(n, .036); r[-6:] = [.04, .043, .043, .037, .025, .008]; tips = [xf(leaf(.07, .035, .3, .3, 5, 4, 'asparagus'), rotz(s * .5), 1, (.42 - k * .1, s * .025, .02)) for k in range(1, 4) for s in (-1, 1)]; return [tube(P, r, 10, 'asparagus')] + tips
ing('asparagus', r=.4, tilt=.05)(spear)
def floret(m, stem, L=.12, r=.045, n=16):
    def f(rng):
        out = [tube([[0, 0, -L], [0, 0, -L * .3], [0, 0, .02]], [.035, .032, .05], 9, stem)]
        for i in range(n):
            a = i * 2.4; q = .1 * math.sqrt(i / n); out.append(xf(lump(ball(r * U(rng, .8, 1.2), 6, m), .28, 2.4, I(rng), 2), None, 1, (q * math.cos(a), q * math.sin(a), .04 - q * .5)))
        M = roty(U(rng, .2, 1.3)); return [xf(p, M) for p in out]
    return f
ing('broccoli', r=.15, tilt=.2)(floret('brocc', 'brocc_stem')); ing('cauliflower', r=.17, tilt=.2)(floret('cauli', 'cauli', .1, .06, 14)); ing('tenderstem', r=.3, tilt=.08)(lambda rng: [xf(p, roty(1.45)) for p in [tube([[0, 0, -.5], [.01, 0, -.2], [0, 0, 0]], [.03, .03, .035], 9, 'brocc_stem')] + [xf(lump(ball(.036 * U(rng, .8, 1.2), 5, 'brocc'), .28, 2.4, I(rng), 2), None, 1, (.075 * math.sqrt(i / 13) * math.cos(i * 2.4), .075 * math.sqrt(i / 13) * math.sin(i * 2.4), .05 - .04 * i / 13)) for i in range(13)]])
ing('caulisteak', r=.5, tilt=.03)(lambda rng: [lump(rbox(.09, .2, .05, .03, 8, 'cauli'), .1, 2, I(rng)), xf(rbox(.07, .28, .05, .03, 8, 'cauli'), None, 1, (0, -.24, 0))] + [xf(lump(ball(.1 * U(rng, .8, 1.15), 8, 'cauli', 1, 1, .55), .28, 2.2, I(rng), 3), None, 1, (.36 * math.cos(a) * (1 if k else .55), .1 + .32 * math.sin(a) * (1 if k else .55), 0)) for k in (0, 1) for a in np.linspace(-.25, math.pi + .25, 9 if k else 5)])
ing('pea', r=.04, tilt=.3)(lambda rng: [ball(.042, 5, 'pea')]); ing('chickpea', r=.055, tilt=.4)(lambda rng: [lump(ball(.056, 6, 'chickpea', 1.08, 1, .96), .1, 1.4, I(rng), 1)]); ing('chickpea_roast', r=.055, tilt=.4)(lambda rng: [lump(ball(.055, 6, 'chickpea_roast', 1.08, 1, .96), .16, 1.4, I(rng), 2)]); ing('corn', r=.03, tilt=.6)(lambda rng: [rbox(.034, .027, .022, .014, 3, 'corn')])
ing('whitebean', r=.07, tilt=.3)(bean('whitebean', .058)); ing('butterbean', r=.1, tilt=.25)(bean('whitebean', .082, 1.45, .2)); ing('flageolet', r=.06, tilt=.3)(bean('greenbeanbean', .048, 1.6)); ing('kidney', r=.06, tilt=.3)(bean('kidney', .052, 1.6)); ing('blackbean', r=.05, tilt=.3)(bean('blackbean', .044)); ing('borlotti', r=.06, tilt=.3)(bean('borlotti', .052)); ing('lentil', r=.03, tilt=.5)(lambda rng: [ball(.03, 3, 'lentil', 1, 1, .45)]); ing('lentil_dark', r=.03, tilt=.5)(lambda rng: [ball(.03, 3, 'lentil_dark', 1, 1, .45)])
def mush(rng):
    r = .12 * U(rng, .8, 1.15); th = np.linspace(0, math.pi, 22); out = [(r * math.cos(a), r * .72 * math.sin(a)) for a in th] + [(-r * .92, -.03), (-r * .36, -.035), (-r * .3, -.15 * r / .12), (r * .3, -.15 * r / .12), (r * .36, -.035), (r * .92, -.03)]
    O = np.array(out); n = len(O); c = O.mean(0); K = np.array([1, .86, .6, .3, .02]); V = []; T = []
    for z in (.018, -.018):
        for k in K: V.append(np.column_stack([c + (O - c) * k, np.full(n, z * (1 if k < 1 else .6))])); T.append(np.full(n, k * .9 if k > .8 else .2 + .2 * k))
    V = np.vstack(V); Q = np.vstack([grid_faces(5, n, wrap_v=True), grid_faces(5, n, wrap_v=True) + 5 * n, np.stack([np.arange(n), (np.arange(n) + 1) % n, (np.arange(n) + 1) % n + 5 * n, np.arange(n) + 5 * n], 1)]); return [part(V, Q, t=np.concatenate(T), mat='mush')]
ing('mushroom', r=.12, tilt=.3)(mush); ing('mushbrown', r=.13, tilt=.3)(blob('mush_brown', .12, 1.2, 1, .45, .4, 1.6, 10)); ing('button', r=.12, tilt=.2)(lambda rng: [lathe(smooth_prof([(.0005, .08), (.07, .065), (.11, .0), (.095, -.03), (.045, -.03), (.04, -.09), (.0005, -.09)], 5), 30, 'mush_brown')])
ing('aubwedge', r=.3, tilt=.1)(lambda rng: [with_t(lump(rbox(.32, .09, .07, .05, 12, 'aub'), .08, 1.5, I(rng)), lambda V: np.where(V[:, 2] < -.02, .95, .3))]); ing('aubhalf', r=.5, tilt=.02)(lambda rng: _aubhalf(rng)); ing('courgette_strip', r=.3, tilt=.2)(lambda rng: [leaf(.6, .14, U(rng, -1.2, 1.2), .05, 18, 5, 'courg', .35, .1)])
def _aubhalf(rng):
    u = np.linspace(0, 1, 40); w = .235 * np.sin(np.pi * (u * .95 + .03) ** .72) ** .6; P = np.stack([u * 1.15 - .6, 0 * u, 0 * u], 1); b = tube(P, w, 24, 'aub_skin', flat=.62); b[0][:, 2] = np.minimum(b[0][:, 2], .0); k = np.linspace(-1, 1, 13); UU, KK = np.meshgrid(np.arange(40), k, indexing='ij'); V = np.stack([P[UU.ravel(), 0], KK.ravel() * w[UU.ravel()] * .98, .012 + .03 * (1 - KK.ravel() ** 2)], 1); x = V[:, 0] * 11; y = V[:, 1] * 11; V[:, 2] -= .02 * ((np.abs((x + y) % 2 - 1) < .16) | (np.abs((x - y) % 2 - 1) < .16)); return [b, part(V, grid_faces(40, 13), t=np.clip(np.abs(KK.ravel()) ** 6 * .7 + .1, 0, 1), mat='aub'), tube([[-.6, 0, 0], [-.7, .01, .01], [-.76, .03, .03]], [.06, .035, .03], 9, 'herb')]
ing('sprout', r=.12, tilt=.4)(lambda rng: [tube(np.stack([np.linspace(-.13, .13, 12), .05 * np.sin(np.linspace(0, 4, 12) + U(rng, 0, 6)), .02 * np.cos(np.linspace(0, 4, 12))], 1), .013, 6, 'sprout'), xf(ball(.026, 4, 'butter', 1.4, 1, 1), None, 1, (.14, .05 * math.sin(4), 0))]); ing('carrotmatch', r=.12, tilt=.4)(lambda rng: [tube(np.stack([np.linspace(-.14, .14, 9), .03 * np.sin(np.linspace(0, 3, 9) + U(rng, 0, 6)), 0 * np.linspace(0, 1, 9)], 1), .014, 4, 'carrot')]); ing('cucmatch', r=.12, tilt=.3)(lambda rng: [with_t(rbox(.15, .024, .024, .006, 5, 'cucumber'), lambda V: np.where(V[:, 2] > .018, .95, .4))]); ing('mooli', r=.12, tilt=.4)(lambda rng: [tube(np.stack([np.linspace(-.14, .14, 9), .03 * np.sin(np.linspace(0, 3, 9) + U(rng, 0, 6)), 0 * np.linspace(0, 1, 9)], 1), .014, 4, 'coconut')]); ing('ginger', r=.08, tilt=.5)(lambda rng: [tube(np.stack([np.linspace(-.09, .09, 6), .01 * np.sin(np.linspace(0, 3, 6)), 0 * np.linspace(0, 1, 6)], 1), .009, 4, 'ginger')]); ing('chip', r=.25, tilt=.2)(lambda rng: [lump(rbox(.27 * U(rng, .8, 1.1), .022, .022, .006, 8, 'chip'), .03, 1, I(rng))]); ing('fatchip', r=.22, tilt=.2)(lambda rng: [lump(rbox(.22 * U(rng, .8, 1.1), .045, .045, .012, 8, 'chip'), .05, 1, I(rng))])
ing('avocado', r=.22, tilt=.12)(lambda rng: [with_t(tube(np.stack([.2 * np.cos(np.linspace(-1.3, 1.3, 20)), .2 * np.sin(np.linspace(-1.3, 1.3, 20)), 0 * np.linspace(0, 1, 20)], 1), .062 * np.sin(np.pi * np.linspace(.06, .94, 20)) ** .5 + .003, 12, 'avocado', flat=.55), lambda V: (np.hypot(V[:, 0], V[:, 1]) - .13) / .135)]); ing('garlic', r=.05, tilt=.4)(sliceround('garlic', .042, .008, 14)); ing('caper', r=.03, tilt=.4)(lambda rng: [ball(.032, 4, 'caper', 1.15, 1, 1)]); ing('kimchi', r=.15, tilt=.4)(lambda rng: [leaf(U(rng, .22, .34), U(rng, .12, .2), U(rng, -1.6, 1.6), .5, 10, 7, 'kimchi', .5, .18, I(rng))]); ing('nori', r=.2, tilt=.1)(lambda rng: [rbox(.2, .13, .004, .003, 6, 'nori')]); ing('pickle', r=.1, tilt=.4)(lambda rng: [leaf(.18, .07, U(rng, -1, 1), .3, 8, 5, 'pickle', .5, .1, I(rng))]); ing('gherkin', r=.12, tilt=.2)(lambda rng: [lump(ball(.09, 10, 'pickle', 2, .7, .7), .12, 2, I(rng))])

# leaves and herbs
ing('basil', r=.14, tilt=.35)(lambda rng: [leaf(U(rng, .2, .3), U(rng, .14, .19), U(rng, .5, 1.3), -.28, 12, 9, 'leaf', .62, .02, I(rng))]); ing('mint', r=.12, tilt=.4)(lambda rng: [leaf(U(rng, .16, .24), U(rng, .1, .14), U(rng, .3, 1), -.2, 14, 9, 'leaf', .7, .05, I(rng), .07)]); ing('thaibasil', r=.13, tilt=.35)(lambda rng: [leaf(U(rng, .2, .28), U(rng, .1, .13), U(rng, .4, 1.1), -.25, 12, 7, 'leaf_dark', .68, .03, I(rng))])
def corianderleaf(m, n=3, r=.055, stem=.12):
    def f(rng):
        out = [tube([[-stem, 0, 0], [-stem * .5, .006, .008], [0, 0, 0]], .006, 5, 'herb')]
        for a in (-1.15, 0, 1.15): out.append(xf(lobed(n, .42, r * U(rng, .85, 1.15), .7, 4, 36, m, 1, 1.2, I(rng)), rotz(a), 1, (0, 0, 0)))
        return out
    return f
ing('coriander', r=.12, tilt=.35)(corianderleaf('leaf')); ing('parsley', r=.12, tilt=.35)(corianderleaf('leaf_dark', 5, .06)); ing('herbbit', r=.02, tilt=.7)(lambda rng: [xf(leaf(.045 * U(rng, .6, 1.4), .03, .4, .3, 3, 3, 'herb'), None, 1)])
ing('curryleaf', r=.1, tilt=.35)(lambda rng: [leaf(U(rng, .15, .2), U(rng, .06, .075), U(rng, -.6, .6), .2, 10, 5, 'leaf_dark', .75)]); ing('limeleaf', r=.12, tilt=.3)(lambda rng: [leaf(.18, .1, .3, .15, 10, 7, 'leaf_dark', .8), xf(leaf(.14, .08, .3, .15, 10, 7, 'leaf_dark', .5), rotz(math.pi))]); ing('bay', r=.16, tilt=.2)(lambda rng: [leaf(.32, .12, .3, .18, 12, 7, 'leaf_sage', .8)]); ing('sage', r=.14, tilt=.35)(lambda rng: [leaf(U(rng, .2, .28), .09, U(rng, -.6, .8), -.2, 12, 7, 'leaf_sage', .75, .03, I(rng))])
ing('rocket', r=.2, tilt=.45)(lambda rng: [_rocket(rng)]); ing('spinach', r=.18, tilt=.45)(lambda rng: [leaf(U(rng, .26, .38), U(rng, .17, .23), U(rng, -.8, 1), -.25, 12, 9, 'leaf_dark', .6, .05, I(rng))]); ing('wilted', r=.16, tilt=.5)(lambda rng: [leaf(U(rng, .24, .4), U(rng, .14, .22), U(rng, -2, 2), .6, 14, 9, 'leaf_wilt', .5, .2, I(rng))]); ing('kale', r=.18, tilt=.45)(lambda rng: [leaf(U(rng, .28, .42), U(rng, .13, .2), U(rng, -1, 1.2), .35, 18, 9, 'kale', .5, .22, I(rng))]); ing('gem', r=.24, tilt=.25)(lambda rng: [leaf(U(rng, .4, .55), U(rng, .24, .32), U(rng, -.9, -.3), .5, 16, 13, 'leaf_pale', .75, .08, I(rng))]); ing('radicchio', r=.2, tilt=.4)(lambda rng: [leaf(U(rng, .28, .4), U(rng, .2, .28), U(rng, -.9, .5), .5, 14, 11, 'radic', .7, .08, I(rng))]); ing('pakchoi', r=.35, tilt=.1)(lambda rng: [leaf(.5, .22, -.4, .7, 14, 9, 'cabbage', .4), xf(leaf(.36, .3, -.5, .3, 12, 9, 'leaf_wilt', .5, .08, I(rng)), None, 1, (.36, 0, .02))])
def _rocket(rng):
    p = leaf(U(rng, .34, .5), .15, U(rng, -.7, 1), .15, 26, 7, 'leaf_dark', 1.3, .03, I(rng)); V = p[0]; u = np.repeat(np.linspace(0, 1, 26), 7); V[:, 1] *= .3 + .7 * np.abs(np.sin(u * 9.5)) ** .7 * (u > .15) + .3 * (u > .72); return p
def dill(rng):
    out = [tube([[0, 0, 0], [.12, .01, .01], [.26, .0, .0]], .006, 5, 'dill')]
    for i in range(13):
        x = .05 + i * .017; s = 1 if i % 2 else -1; L = .1 * (1 - abs(i / 13 - .35)); out.append(tube([[x, 0, .005], [x + L * .5, s * L * .55, .02], [x + L, s * L * .8, .01]], .0042, 4, 'dill')); out.append(tube([[x + L * .4, s * L * .45, .015], [x + L * .9, s * L * .35, .025]], .0036, 4, 'dill'))
    return out
ing('dill', r=.15, tilt=.35)(dill)
def sprig(m, L=.4, nl=22, ll=.07, lw=.018):
    def f(rng):
        x = np.linspace(0, L, 12); out = [tube(np.stack([x, .03 * np.sin(x * 6), 0 * x], 1), .008, 6, 'rosemary')]
        for i in range(nl):
            q = (i + 1) / nl * L; s = i * 2.4; out.append(xf(leaf(ll * (1.1 - .4 * i / nl), lw, .2, .2, 5, 3, m), rotx(s) @ rotz(.75), 1, (q, .03 * math.sin(q * 6), 0)))
        return out
    return f
ing('rosemary', r=.2, tilt=.12)(sprig('rosemary')); ing('thyme', r=.15, tilt=.2)(sprig('rosemary', .28, 16, .035, .02)); ing('oregano', r=.15, tilt=.2)(sprig('leaf', .24, 12, .06, .045)); ing('watercress', r=.17, tilt=.35)(lambda rng: [tube([[-.2, 0, 0], [0, .01, .01]], .009, 6, 'herb')] + [xf(lobed(1, .1, .055 * U(rng, .8, 1.2), 1, 4, 26, 'leaf_dark', 1, .8, I(rng)), rotz(a), 1, (o, 0, .01)) for a, o in ((0, 0), (1.2, -.03), (-1.2, -.03), (1.5, -.1), (-1.5, -.1))])

# nuts, seeds, crumbs
ing('sesame', r=.02, tilt=.5, follow=.5)(lambda rng: [ball(.017, 2, 'sesame', 1.5, .95, .5)]); ing('sesame_black', r=.02, tilt=.5)(lambda rng: [ball(.017, 2, 'sesame_black', 1.5, .95, .5)]); ing('peanut', r=.04, tilt=.5)(bit('peanut', .038, 3)); ing('almond', r=.06, tilt=.4)(lambda rng: [leaf(.11, .065, .2, .05, 7, 5, 'almond', .8)]); ing('almondwhole', r=.06, tilt=.4)(lambda rng: [ball(.055, 6, 'peanut', 1.6, 1, .6)]); ing('walnut', r=.08, tilt=.4)(blob('walnut', .07, 1.2, 1, .7, .6, 2.6, 8)); ing('pinenut', r=.04, tilt=.4)(lambda rng: [ball(.027, 4, 'pinenut', 1.9, 1, .9)]); ing('pistachio', r=.03, tilt=.5)(bit('pistachio', .026, 3)); ing('pom', r=.04, tilt=.5)(lambda rng: [lump(ball(.034, 4, 'pom', 1.2, 1, .95), .14, 1.2, I(rng), 1)]); ing('crumb', r=.02, tilt=.6)(bit('crumb', .02, 2)); ing('cashew', r=.07, tilt=.4)(lambda rng: [tube(np.stack([.055 * np.cos(np.linspace(0, 3.3, 14)), .055 * np.sin(np.linspace(0, 3.3, 14)), 0 * np.linspace(0, 1, 14)], 1), .03 * np.sin(np.pi * np.linspace(.12, .88, 14)) ** .5, 9, 'sesame')])
ing('spice', r=.01, tilt=.6)(bit('spice', .009, 1)); ing('pepper', r=.01, tilt=.6)(bit('peppercorn', .011, 1)); ing('peppercorn', r=.03, tilt=.3)(lambda rng: [lump(ball(.026, 4, 'peppercorn'), .16, 2.4, I(rng))]); ing('salt', r=.02, tilt=.5)(lambda rng: [rbox(.014 * U(rng, .5, 1.4), .012, .006, .002, 1, 'salt')]); ing('flake', r=.02, tilt=.6)(lambda rng: [xf(leaf(.034 * U(rng, .5, 1.3), .024, .4, .2, 3, 3, 'chilliflake'))]); ing('raisin', r=.05, tilt=.4)(blob('raisin', .038, 1.3, 1, .75, .35, 2, 6)); ing('seeds', r=.03, tilt=.5)(bit('seedmix', .022, 2)); ing('cumin', r=.02, tilt=.5)(lambda rng: [ball(.012, 2, 'walnut', 2.2, .8, .8)]); ing('sugar', r=.01, tilt=.5)(bit('sugar', .008, 1)); ing('coconutflake', r=.06, tilt=.5)(lambda rng: [leaf(.12, .04, U(rng, -1.5, 1.5), .1, 7, 3, 'coconut', .5)]); ing('staranise', r=.1, tilt=.2)(lambda rng: [xf(ball(.045, 5, 'walnut', 1.4, .5, .5), rotz(a), 1, (.065 * math.cos(a), .065 * math.sin(a), 0)) for a in np.arange(8) * TAU / 8]); ing('cinnamon', r=.2, tilt=.08)(lambda rng: [tube([[-.22, 0, 0], [0, .005, 0], [.22, 0, 0]], .032, 12, 'walnut')])

# bread, pastry, dumplings
@ing(r=.7, tilt=.03, follow=.2)
def flatbread(rng): return _flat(rng, .62, 'flat')
def _flat(rng, r, m, h=.03, sx=1.0):
    k = np.linspace(.001, 1, 22); th = np.linspace(0, TAU, 80, endpoint=False); s = I(rng); R = r * (1 + .035 * np.sin(th * 3 + s) + .02 * np.sin(th * 5 + s)); X = (k[:, None] * R * np.cos(th)).ravel() * sx; Y = (k[:, None] * R * np.sin(th)).ravel(); P = np.stack([X, Y, 0 * X], 1); Z = h * (1 - np.repeat(k, 80) ** 8) + .022 * fbm(P / r, 3.2, 3, s) * r / .6; T = np.clip(.5 + fbm(P / r, 3, 2, s), 0, 1)
    top = part(np.stack([X, Y, Z], 1), grid_faces(22, 80, wrap_v=True), t=T, mat=m); return [top]
ing('naan', r=.6, tilt=.04, follow=.2)(lambda rng: _flat(rng, .5, 'flat', .05, 1.35)); ing('minibread', r=.36, tilt=.05, follow=.3)(lambda rng: _flat(rng, .34, 'flat', .03, 1.1)); ing('tostada', r=.36, tilt=.05, follow=.3)(lambda rng: _flat(rng, .36, 'tortilla', .025)); ing('dosa', r=.8, tilt=0, follow=0)(lambda rng: [lump(tube(np.stack([np.linspace(-.95, .95, 40), .03 * np.sin(np.linspace(0, 5, 40)), 0 * np.linspace(0, 1, 40)], 1), .2, 36, 'omelette', flat=.55, cap=False), .06, 1.6, I(rng))]); ing('pancake', r=.75, tilt=0, follow=0)(lambda rng: [lump(rnd(rbox(.74, .74, .07, .05, 34, 'okono')), .05, 2.4, I(rng))])
def slicebread(m, L=.4, W=.27, H=.045):
    def f(rng): p = rbox(L, W, H, .03, 16, m); V = p[0]; p[3] = np.clip(edge(V / [L, W, 1]) ** 8, 0, 1); V[:, 1] *= 1 + .08 * np.sin(V[:, 0] / L * 3); return [lump(p, .04, 2, I(rng))]
    return f
ing('toast', r=.4, tilt=.05)(slicebread('toast')); ing('rye', r=.36, tilt=.05)(slicebread('rye', .36, .24, .035)); ing('baguette', r=.22, tilt=.15)(slicebread('toast', .21, .14, .035)); ing('crouton', r=.09, tilt=.4)(chunk('toast', .085, .12, .85, .25, 6)); ing('cracker', r=.2, tilt=.25)(lambda rng: [rbox(.24 * U(rng, .8, 1.1), .1, .01, .008, 8, 'cracker')]); ing('roll', r=.25, tilt=.05)(lambda rng: [lump(ball(.25, 16, 'pastry', 1, 1, .72), .06, 1.5, I(rng))]); ing('york', r=.33, tilt=.08)(lambda rng: [lump(lathe(smooth_prof([(.0005, .05), (.13, .06), (.2, .2), (.27, .27), (.32, .22), (.28, .1), (.2, .0)], 6), 48, 'york'), .16, 1.7, I(rng))])
ing('sausage', r=.35, tilt=.05)(lambda rng: [tube(np.stack([np.linspace(-.34, .34, 26), .07 * np.sin(np.linspace(0, 3.1, 26)), 0 * np.linspace(0, 1, 26)], 1), .095 * np.minimum(1, np.sin(np.pi * np.linspace(.03, .97, 26)) * 3.2) ** .5, 18, 'sausage')]); ing('sausageroll', r=.25, tilt=.05)(lambda rng: [lump(tube([[-.2, 0, 0], [-.07, 0, 0], [.07, 0, 0], [.2, 0, 0]], .13, 26, 'pastry', flat=.85, cap=False), .05, 2, I(rng)), xf(ball(.115, 10, 'meat_pale', .3, 1, .85), None, 1, (.185, 0, 0)), xf(ball(.115, 10, 'meat_pale', .3, 1, .85), None, 1, (-.185, 0, 0))])
def dumpling(m):
    def f(rng):
        u = np.linspace(0, 1, 34); a = -1.15 + 2.3 * u; P = np.stack([.2 * np.sin(a), -.2 * np.cos(a) + .15, 0 * u], 1); b = tube(P, .1 * np.sin(np.pi * (u * .94 + .03)) ** .6 + .008, 18, m, flat=.82); V = b[0]; b[3] = np.clip((V[:, 2] + .09) / .18, 0, 1)
        c = tube(np.stack([.215 * np.sin(a) * 1.02, -.2 * np.cos(a) + .15 + .012 * np.sin(u * 60), .085 * np.sin(np.pi * u) ** .5 + .01 * np.cos(u * 60)], 1), .018, 7, m, flat=.6); c[3][:] = .9; return [b, c]
    return f
ing('gyoza', r=.24, tilt=.06)(lambda rng: [xf(p, rotx(math.pi * .0)) for p in dumpling('dough_seared')(rng)]); ing('dumpling', r=.24, tilt=.06)(dumpling('dough_white')); ing('momo', r=.2, tilt=.04)(lambda rng: [_momo(rng)])
def _momo(rng):
    k = np.linspace(0, 1, 26); th = np.linspace(0, TAU, 84, endpoint=False); K, T = np.meshgrid(k, th, indexing='ij'); prof = .19 * np.sin(np.pi * (.5 + .5 * K ** 1.3)) ** .7 + .028 * (K > .5) * K; R = prof * (1 + .1 * K * np.cos(T * 14 + K * 3)); Z = .19 * K ** .85; return part(np.stack([R * np.cos(T), R * np.sin(T), Z], 2).reshape(-1, 3), grid_faces(26, 84, wrap_v=True), t=K.ravel(), mat='dough_white')
ing('samosa', r=.25, tilt=.1)(lambda rng: [lump(_pyr(.24, .3, 'fried'), .05, 2.2, I(rng))]); ing('summerroll', r=.36, tilt=.04)(lambda rng: [tube(np.stack([np.linspace(-.3, .3, 20), 0 * np.linspace(0, 1, 20), 0 * np.linspace(0, 1, 20)], 1), .115 * np.minimum(1, np.sin(np.pi * np.linspace(.02, .98, 20)) * 5) ** .4, 22, 'ricepaper')] + [xf(p, rotz(U(rng, -.4, .4)), .75, (x, .0, .045)) for x in (-.17, .0, .17) for p in prawn(rng)] + [xf(leaf(.2, .1, .1, 0, 8, 5, 'leaf', .6), rotz(a), 1, (x, -.05, .06)) for x, a in ((-.2, .4), (.02, -.3))])
def _pyr(r, h, m): p = rbox(r, r, r * .6, .06, 14, m); V = p[0]; k = (V[:, 0] + r) / (2 * r); V[:, 1] *= (1 - .82 * k); V[:, 2] *= (1 - .55 * k); return p
ing('baklava', r=.2, tilt=.03)(lambda rng: [xf(q, None) for i in range(6) for q in [_dia(.19, .014, 'filo', -.075 + i * .028, rng)]] + [_dia(.18, .012, 'pistachio', -.02, rng), xf(ball(.05, 6, 'pistachio', 1, 1, .4), None, 1, (0, 0, .08))])
def _dia(r, h, m, z, rng): p = rbox(r * U(rng, .97, 1.03), r * U(rng, .97, 1.03), h, h * .8, 8, m); V = p[0] @ rotz(math.pi / 4).T; V[:, 0] *= 1.25; V[:, 1] *= .78; V[:, 2] += z; p[0] = V; return p

# sweet things
ing('blackberry', r=.08, tilt=.3)(lambda rng: [xf(ball(.022, 3, 'blackberry'), None, 1, (.055 * math.sqrt(1 - z * z) * math.cos(i * 2.4), .055 * math.sqrt(1 - z * z) * math.sin(i * 2.4), .068 * z)) for i, z in enumerate(np.linspace(-.9, .95, 34))]); ing('raspberry', r=.08, tilt=.3)(lambda rng: [xf(ball(.019, 3, 'raspberry'), None, 1, (.055 * (1.1 - .35 * (z + 1) / 2) * math.sqrt(1 - z * z) * math.cos(i * 2.4), .055 * (1.1 - .35 * (z + 1) / 2) * math.sqrt(1 - z * z) * math.sin(i * 2.4), .072 * z)) for i, z in enumerate(np.linspace(-.8, .95, 44))])
def straw(rng):
    r = .13; b = ball(r, 12, 'strawberry', 1.3, 1, .8); V = b[0]; V[:, 1] *= 1 - .5 * V[:, 0] / (1.3 * r) * (V[:, 0] > 0); V[:, 2] = np.minimum(V[:, 2], 0); b[3][:] = .9; k = np.linspace(.001, 1, 8); f = lathe(np.stack([k * r, np.full(8, .003)], 1), 36, 'strawberry', t=k * .9); W = f[0]; W[:, 0] *= 1.3; W[:, 1] *= 1 - .5 * W[:, 0] / (1.3 * r) * (W[:, 0] > 0); return [b, f]
ing('strawberry', r=.14, tilt=.25)(straw); ing('cherry', r=.09, tilt=.2)(lambda rng: [ball(.088, 9, 'cherry', 1, 1, .92), tube([[0, 0, .07], [.02, .01, .18], [.07, .03, .28]], .006, 5, 'herb')]); ing('cherrypit', r=.09, tilt=.2)(lambda rng: [ball(.085, 9, 'cherry', 1, 1, .85)]); ing('mango', r=.2, tilt=.12)(slab(.27, .075, .035, 'mango', lambda P: 0 * P[:, 0], .03)); ing('rhubarb', r=.18, tilt=.15)(lambda rng: [tube([[-.17, 0, 0], [0, .005, 0], [.17, 0, 0]], .05, 12, 'rhubarb', flat=.7, t='round')]); ing('applewedge', r=.18, tilt=.1)(lambda rng: [with_t(tube(np.stack([.19 * np.cos(np.linspace(-1.1, 1.1, 16)), .19 * np.sin(np.linspace(-1.1, 1.1, 16)), 0 * np.linspace(0, 1, 16)], 1), .05 * np.sin(np.pi * np.linspace(.06, .94, 16)) ** .5, 10, 'apple', flat=.7), lambda V: (np.hypot(V[:, 0], V[:, 1]) - .15) / .09)]); ing('applecooked', r=.18, tilt=.1)(lambda rng: [lump(ball(.19, 14, 'apple_cooked', 1.15, .8, .5), .1, 1.4, I(rng))]); ing('pear', r=.45, tilt=.02)(lambda rng: [xf(lathe(smooth_prof([(.0005, 0), (.16, .015), (.235, .15), (.2, .33), (.115, .5), (.085, .63), (.04, .7), (.0005, .71)], 7), 44, 'pear'), roty(1.35) , 1), xf(tube([[0, 0, .69], [.02, 0, .78], [.05, 0, .84]], .014, 7, 'walnut'), roty(1.35))])
ing('passion', r=.03, tilt=.2)(lambda rng: [ball(.05 * U(rng, .8, 1.2), 5, 'passion', 1.2, 1, .5), xf(ball(.02, 3, 'passionseed', 1.4, .9, .7), None, 1, (0, 0, .015))]); ing('popcorn', r=.13, tilt=.8)(lambda rng: [xf(lump(ball(.07 * U(rng, .8, 1.2), 7, 'popcorn'), .3, 1.6, I(rng), 2), None, 1, (.055 * math.cos(a), .055 * math.sin(a), U(rng, -.03, .04))) for a in np.arange(4) * 1.6 + U(rng, 0, 6)]); ing('chocchunk', r=.06, tilt=.4)(chunk('choc', .055, .1, .5, .2, 4)); ing('chocshave', r=.08, tilt=.5)(lambda rng: [leaf(.15, .05, U(rng, 1, 4), 0, 9, 3, 'choc', .4)]); ing('date', r=.12, tilt=.2)(blob('date', .1, 1.5, .8, .7, .12, 2, 9)); ing('energyball', r=.16, tilt=.05)(lambda rng: [lump(ball(.16, 12, 'date'), .1, 3, I(rng), 3)]); ing('meringue', r=.25, tilt=.1)(lambda rng: [_swirlcone(.24, .27, 'meringue', 7)]); ing('meringuebit', r=.12, tilt=.4)(blob('meringue', .12, 1.2, 1, .8, .5, 1.6, 9)); ing('madeleine', r=.26, tilt=.12)(lambda rng: [_mad(rng)]); ing('amaretti', r=.15, tilt=.1)(lambda rng: [lump(ball(.15, 12, 'cookie', 1, 1, .5), .14, 2.4, I(rng), 4)]); ing('biscuit', r=.3, tilt=.06)(lambda rng: [rbox(.32, .08, .04, .035, 12, 'sponge')])
def _mad(rng): p = ball(.24, 18, 'caketop', 1.28, .8, .42); V = p[0]; a = np.arctan2(V[:, 1], V[:, 0] + .38); V[:, 2] *= 1 + .13 * np.cos(a * 22) * (V[:, 2] > 0); V[:, 1] *= 1 + .28 * V[:, 0] / .3; return p
def cookie(m, bits='chocchunk', r=.27):
    def f(rng):
        out = [lump(rnd(rbox(r, r, .05, .045, 18, m)), .09, 2.2, I(rng), 4)]
        for _ in range(9): a = U(rng, 0, 6.3); q = U(rng, 0, r * .75); out += [xf(p, rotz(a), .9, (q * math.cos(a), q * math.sin(a), .045)) for p in ING[bits]['fn'](rng)]
        return out
    return f
ing('cookie', r=.28, tilt=.06)(cookie('cookie')); ing('choccookie', r=.26, tilt=.06)(cookie('choc_matte', 'almond', .25)); ing('brownie', r=.25, tilt=.05)(lambda rng: [lump(rbox(.21, .21, .1, .025, 14, 'choc_matte'), .05, 2.4, I(rng), 4)]); ing('buttercup', r=.2, tilt=.04)(lambda rng: [lathe([(.0005, .07), (.15, .07), (.175, .062), (.18, .05), (.15, -.06), (.0005, -.06)], 60, 'choc_gloss')]); ing('chocbanana', r=.13, tilt=.12)(lambda rng: [ball(.12, 10, 'choc_gloss', 1, 1, .55)] + [xf(q, rotz(a), .8, (.055 * math.cos(a), .055 * math.sin(a), .058)) for a in (0, 2, 4) for q in ING['peanut']['fn'](rng)]); ing('stickypud', r=.4, tilt=0)(lambda rng: [lump(rbox(.36, .32, .19, .06, 18, 'sponge_dark'), .06, 1.8, I(rng))])

# pasta shapes
ing('rigatoni', r=.12, tilt=.5)(lambda rng: [_tubepasta(rng, 'pasta', .11, .055)]); ing('macaroni', r=.09, tilt=.5)(lambda rng: [_bent(rng, 'pasta_cream')]); ing('ditalini', r=.05, tilt=.6)(lambda rng: [_tubepasta(rng, 'pasta', .035, .035)]); ing('orecchiette', r=.09, tilt=.5)(lambda rng: [_cup(rng, 'pasta')]); ing('trofie', r=.11, tilt=.4)(lambda rng: [_twist(rng, 'pasta_green')]); ing('gnocchi', r=.1, tilt=.3)(lambda rng: [_gnoc(rng)]); ing('tteok', r=.12, tilt=.3)(lambda rng: [rbox(.13, .045, .045, .04, 8, 'koreanrice' if 'koreanrice' in MATS else 'chicken_glaze')])
def _tubepasta(rng, m, L, r):
    th = np.linspace(0, TAU, 28, endpoint=False); rr = r * (1 + .05 * (np.arange(28) % 2)); V = []; 
    for x, k in ((-L, 1), (L, 1), (L, .72), (-L, .72)): V.append(np.stack([x + 0 * th, k * rr * np.cos(th), k * rr * np.sin(th)], 1))
    return part(np.vstack(V), np.vstack([grid_faces(4, 28, wrap_v=True), np.stack([84 + np.arange(28), 84 + (np.arange(28) + 1) % 28, (np.arange(28) + 1) % 28, np.arange(28)], 1)]), mat=m)
def _bent(rng, m): a = np.linspace(0, 1.9, 14); return tube(np.stack([.085 * np.cos(a), .085 * np.sin(a), 0 * a], 1), .036, 11, m, cap=False)
def _cup(rng, m): return lathe(smooth_prof([(.0005, -.035), (.05, -.022), (.085, .022), (.092, .03), (.08, .034), (.045, -.005), (.0005, -.015)], 4), 24, m)
def _twist(rng, m): u = np.linspace(0, 1, 28); return tube(np.stack([.26 * (u - .5), .016 * np.sin(u * 22), .016 * np.cos(u * 22)], 1), .025 * np.sin(np.pi * np.clip(u, .02, .98)) ** .4, 8, m)
def _gnoc(rng): p = ball(.082, 12, 'pasta_cream', 1.3, .95, .85); V = p[0]; V[:, 2] += .007 * np.sin(V[:, 0] * 90) * (V[:, 2] > 0); return p
ing('grilled_leek', r=.3, tilt=.06)(lambda rng: [tube([[-.3, 0, 0], [0, .01, 0], [.3, 0, 0]], .06, 14, 'leek', t='round')])
ing('skewer', r=.7, tilt=.02)(lambda rng: _skewer(rng, 'chicken_glaze')); ing('skewer_lamb', r=.7, tilt=.02)(lambda rng: _skewer(rng, 'meat')); ing('skewer_spice', r=.7, tilt=.02)(lambda rng: _skewer(rng, 'chicken_red'))
def _skewer(rng, m): return [tube([[-.85, 0, 0], [0, 0, 0], [.78, 0, 0]], .014, 7, 'wood')] + [xf(lump(rbox(.1, .115, .085, .055, 9, m), .16, 1.6, I(rng)), rotz(U(rng, -.15, .15)), 1, (x, 0, 0)) for x in np.linspace(-.42, .66, 6)]

# a few more, for particular recipes
defmat('okra', [(0, 'e8efc0'), (.4, '9fc25a'), (1, '5d9130')], rough=.3, coat=.5, var=.14)
defmat('injera', 'b58a63', rough=.7, var=0, spots=('7f5838', 14, .3, .2), bump=(1, 34))
defmat('tteok', 'f3dcc4', rough=.2, coat=.7, sss=.2, var=.04)
defmat('celery', [(0, 'dcebab'), (1, 'a8cc62')], rough=.3, coat=.4, var=.1)
defmat('pineapple', 'f6cf3a', rough=.24, coat=.6, sss=.15, var=.1)
defmat('grape', 'b32a48', rough=.16, coat=.8, sss=.2, var=.16)
defmat('cheesetoast', [(0, 'f2c04a'), (1, 'c9782a')], rough=.26, coat=.5, var=.04, spots=('7c3a12', 7, .42, .3), bump=(.6, 20))
defmat('bun', 'c97f33', rough=.26, coat=.55, var=.04, spots=('9c5518', 3, .4, .5))
defmat('slawmix', 'f1f2d8', rough=.3, coat=.4, var=.12)
ing('okra', r=.06, tilt=.4)(sliceround('okra', .055, .03, 12)); ing('tteok', r=.13, tilt=.3)(lambda rng: [rbox(.14, .045, .045, .042, 8, 'tteok')]); ing('edamame', r=.06, tilt=.4)(bean('pea', .046, 1.6)); ing('pineapple', r=.1, tilt=.4)(chunk('pineapple', .09, .1, .7, .3, 6)); ing('grape', r=.09, tilt=.2)(lambda rng: [ball(.085, 9, 'grape', 1.12, 1, .95)])
ing('celery', r=.07, tilt=.5)(chunk('celery', .06, .1, .6, .4, 5)); ing('eggstrip', r=.12, tilt=.4)(curl('omelette', .16, .026, 2)); ing('burntend', r=.12, tilt=.3)(chunk('meat_glaze', .115, .16, .85, .3, 8)); ing('cheesetoast', r=.3, tilt=.04)(lambda rng: [q for q in slicebread('toast', .3, .2, .035)(rng)] + [xf(lump(rbox(.28, .18, .03, .025, 12, 'cheesetoast'), .1, 2, I(rng)), None, 1, (0, 0, .04))])
ing('rarebit', r=.45, tilt=.03)(lambda rng: [q for q in slicebread('toast', .5, .33, .05)(rng)] + [xf(lump(rbox(.48, .31, .035, .03, 18, 'cheesetoast'), .08, 2, I(rng), 4), None, 1, (0, 0, .055))])
ing('bun', r=.4, tilt=.04)(lambda rng: [lump(ball(.38, 20, 'bun', 1, 1, .62), .04, 1.4, I(rng))]); ing('slaw', r=.1, tilt=.6)(curl('slawmix', .15, .013, 2.4)); ing('sweetpot', r=.14, tilt=.15)(sliceround('carrot', .15, .035, 26)); ing('pita', r=.35, tilt=.06, follow=.3)(lambda rng: _flat(rng, .33, 'flat', .05, 1.2))
ing('caulifull', r=.5, tilt=.0)(lambda rng: [xf(lump(ball(.12 * U(rng, .85, 1.2), 8, 'cauli'), .28, 2.2, I(rng), 3), None, 1, (.36 * math.sqrt(1 - z * z) * math.cos(i * 2.4), .36 * math.sqrt(1 - z * z) * math.sin(i * 2.4), .3 * z)) for i, z in enumerate(np.linspace(0, .98, 26))])
ing('lasagne', r=.5, tilt=0)(lambda rng: [q for i in range(5) for q in [xf(lump(rbox(.5, .36, .022, .018, 14, 'pasta'), .03, 1.6, I(rng)), None, 1, (0, 0, i * .085)), xf(lump(rbox(.48, .345, .03, .026, 14, 'mince' if i % 2 == 0 else 'cream'), .07, 2.4, I(rng), 4), None, 1, (0, 0, i * .085 + .043))]] + [xf(lump(rbox(.51, .37, .035, .03, 18, 'cheesetoast'), .06, 2, I(rng), 4), None, 1, (0, 0, .45))])
ing('moussaka', r=.5, tilt=0)(lambda rng: [q for i in range(3) for q in [xf(lump(rbox(.5, .36, .03, .024, 14, 'aub'), .05, 1.6, I(rng)), None, 1, (0, 0, i * .12)), xf(lump(rbox(.485, .35, .045, .04, 14, 'mince'), .08, 2.4, I(rng), 4), None, 1, (0, 0, i * .12 + .06))]] + [xf(lump(rbox(.51, .37, .09, .05, 18, 'custard'), .03, 2, I(rng), 3), None, 1, (0, 0, .44)), xf(lump(rbox(.505, .365, .02, .016, 18, 'cheesetoast'), .05, 2, I(rng), 4), None, 1, (0, 0, .535))])
ing('ham', r=.18, tilt=.4)(lambda rng: [leaf(U(rng, .3, .42), U(rng, .16, .22), U(rng, -1.6, 1.2), .4, 14, 9, 'ham', .45, .14, I(rng))])
