import { globalScene } from "#app/global-scene";
import { getTypeDamageMultiplier } from "#data/type";
import { PokemonType } from "#enums/pokemon-type";
import { TextStyle } from "#enums/text-style";
import { addTextObject } from "#ui/text";
import { addWindow, WindowVariant } from "#ui/ui-theme";
import { getLocalizedSpriteKey } from "#utils/common";

/** The types of one team member, used to compute team type coverage */
export interface TeamMemberTypes {
  type1: PokemonType;
  type2: PokemonType | null;
}

/** The 18 regular types, in enum order, shown in the coverage panel */
const COVERAGE_TYPES: PokemonType[] = Array.from({ length: 18 }, (_, i) => i as PokemonType);

const BAD_COLOR = "#f89890";
const GOOD_COLOR = "#98d870";
const NEUTRAL_COLOR = "#808080";

const ROWS_PER_COLUMN = 9;
const COLUMN_OFFSETS = [6, 90];
const ROW_START_Y = 16;
const ROW_HEIGHT = 15;
const COUNT_OFFSETS = { weak: 30, resist: 48, coverage: 66 };

/**
 * An overlay for the starter select screen summarizing the current team's type matchups, with one
 * row per attacking/defending type:
 * - `W`: how many team members take super-effective damage from that type
 * - `R`: how many team members resist (or are immune to) that type
 * - `SE`: how many team members can hit that type super-effectively with one of their own types (STAB)
 */
export class TeamCoveragePanel extends Phaser.GameObjects.Container {
  private weakTexts: Phaser.GameObjects.Text[] = [];
  private resistTexts: Phaser.GameObjects.Text[] = [];
  private coverageTexts: Phaser.GameObjects.Text[] = [];

  constructor(x: number, y: number, width = 172, height = 152) {
    super(globalScene, x, y);

    this.add(addWindow(0, 0, width, height, false, false, undefined, undefined, WindowVariant.THIN));

    for (const columnX of COLUMN_OFFSETS) {
      for (const [key, offset] of Object.entries(COUNT_OFFSETS)) {
        const header = addTextObject(
          columnX + offset,
          4,
          key === "coverage" ? "SE" : key === "weak" ? "W" : "R",
          TextStyle.TOOLTIP_CONTENT,
          { fontSize: "36px" },
        );
        header.setOrigin(0.5, 0);
        this.add(header);
      }
    }

    COVERAGE_TYPES.forEach((type, i) => {
      const columnX = COLUMN_OFFSETS[Math.floor(i / ROWS_PER_COLUMN)];
      const rowY = ROW_START_Y + (i % ROWS_PER_COLUMN) * ROW_HEIGHT;

      const typeSprite = globalScene.add.sprite(columnX, rowY + 4, getLocalizedSpriteKey("types"));
      typeSprite.setScale(0.5);
      typeSprite.setOrigin(0, 0.5);
      typeSprite.setFrame(PokemonType[type].toLowerCase());
      this.add(typeSprite);

      for (const [key, offset] of Object.entries(COUNT_OFFSETS)) {
        const countText = addTextObject(columnX + offset, rowY, "-", TextStyle.WINDOW, { fontSize: "40px" });
        countText.setOrigin(0.5, 0);
        this.add(countText);
        if (key === "weak") {
          this.weakTexts.push(countText);
        } else if (key === "resist") {
          this.resistTexts.push(countText);
        } else {
          this.coverageTexts.push(countText);
        }
      }
    });

    this.setVisible(false);
  }

  /**
   * Recompute and display the coverage counts for the given team
   * @param team the types of each current team member
   */
  update(team: TeamMemberTypes[]): void {
    COVERAGE_TYPES.forEach((type, i) => {
      let weak = 0;
      let resist = 0;
      let coverage = 0;
      for (const member of team) {
        let multiplier = getTypeDamageMultiplier(type, member.type1);
        if (member.type2 != null) {
          multiplier *= getTypeDamageMultiplier(type, member.type2);
        }
        if (multiplier > 1) {
          weak++;
        } else if (multiplier < 1) {
          resist++;
        }

        const stabTypes = member.type2 == null ? [member.type1] : [member.type1, member.type2];
        if (stabTypes.some(stab => getTypeDamageMultiplier(stab, type) > 1)) {
          coverage++;
        }
      }

      if (team.length === 0) {
        this.weakTexts[i].setText("-").setColor(NEUTRAL_COLOR);
        this.resistTexts[i].setText("-").setColor(NEUTRAL_COLOR);
        this.coverageTexts[i].setText("-").setColor(NEUTRAL_COLOR);
      } else {
        this.weakTexts[i].setText(`${weak}`).setColor(weak > 0 ? BAD_COLOR : NEUTRAL_COLOR);
        this.resistTexts[i].setText(`${resist}`).setColor(resist > 0 ? GOOD_COLOR : NEUTRAL_COLOR);
        this.coverageTexts[i].setText(`${coverage}`).setColor(coverage > 0 ? GOOD_COLOR : BAD_COLOR);
      }
    });
  }
}
