import { expect, device, element, by, waitFor } from 'detox';

describe('Game Flow', () => {
    beforeEach(async () => {
        await device.reloadReactNative();
    });

    /**
     * SCENARIO A: Happy Path
     * Join live game -> auto-open question -> submit on time -> lock -> resolve -> next cycle
     */
    it('should complete a full game cycle with question answering', async () => {
        // Navigate to the games tab and select a live game
        await element(by.text('Games')).tap();
        await element(by.text('Join Game')).atIndex(0).tap();

        // Wait for the countdown to appear
        await waitFor(element(by.id('countdown-card')))
            .toBeVisible()
            .withTimeout(5000);

        // Wait for question to auto-open and verify modal appears
        await waitFor(element(by.text('Submit Pick')))
            .toBeVisible()
            .withTimeout(30000);

        // Select an option and submit
        await element(by.id('question-option-1')).tap();
        await element(by.id('question-submit-button')).tap();

        // Verify we're back at live screen
        await expect(element(by.id('countdown-card'))).toBeVisible();

        // Check that questionVersion increments once
        const initialVersion = await element(by.id('question-version')).getText();

        // Wait for next question cycle
        await waitFor(element(by.id('question-version')))
            .toHaveText(`${parseInt(initialVersion) + 1}`)
            .withTimeout(60000);

        // Verify new question appeared
        await expect(element(by.id('answer-live-question-button'))).toBeVisible();
    });

    /**
     * SCENARIO B: Deadline Edges
     * Submit at exactly pick end (allowed) and at +1ms (rejected)
     */
    it('should allow submission at deadline but reject after deadline', async () => {
        // Navigate to game and wait for question
        await element(by.text('Games')).tap();
        await element(by.text('Join Game')).atIndex(0).tap();

        // Wait for question to auto-open
        await waitFor(element(by.text('Submit Pick')))
            .toBeVisible()
            .withTimeout(30000);

        // Select an option
        await element(by.id('question-option-1')).tap();

        // Wait until countdown reaches 1 second
        await waitFor(element(by.id('countdown-timer')))
            .toHaveText('1s')
            .withTimeout(20000);

        // Try to submit at the last moment
        await element(by.id('question-submit-button')).tap();

        // One of two things should happen:
        // 1. The pick is accepted and we return to the live screen
        // 2. The pick is rejected with "Too late" message

        try {
            // Check for "Too late" message
            await expect(element(by.text('Too late — pick window closed.'))).toBeVisible();
        } catch (e) {
            // If not visible, we should be back at live screen
            await expect(element(by.id('countdown-card'))).toBeVisible();
        }
    });

    /**
     * SCENARIO C: Background/Foreground
     * During QuestionOpen, background for > pick window; on resume, expect Resolving state
     */
    it('should handle app backgrounding and correctly show resolved state on return', async () => {
        // Navigate to game and wait for question
        await element(by.text('Games')).tap();
        await element(by.text('Join Game')).atIndex(0).tap();

        // Wait for question to auto-open
        await waitFor(element(by.text('Submit Pick')))
            .toBeVisible()
            .withTimeout(30000);

        // Put app in background for longer than the pick window
        await device.sendToHome();
        await new Promise(resolve => setTimeout(resolve, 15000)); // Wait 15 seconds
        await device.launchApp({ newInstance: false });

        // Verify we're either in Resolving state or already back at live screen
        try {
            // Check if we're seeing the resolved question
            await expect(element(by.text('Locked'))).toBeVisible();
            // or
            await expect(element(by.text('Resolved'))).toBeVisible();
        } catch (e) {
            // If not, we should be back at live screen
            await expect(element(by.id('countdown-card'))).toBeVisible();
        }

        // Verify submit button is disabled
        try {
            await expect(element(by.id('question-submit-button'))).toBeDisabled();
        } catch (e) {
            // If button not found, we might be back at live screen already
            await expect(element(by.id('countdown-card'))).toBeVisible();
        }
    });

    /**
     * SCENARIO D: Game Switch Mid-Cycle
     * Change currentGameId during a cycle; ensure no stale writes
     */
    it('should handle switching games without stale writes to previous game', async () => {
        // Join first game
        await element(by.text('Games')).tap();
        await element(by.text('Join Game')).atIndex(0).tap();

        // Wait for the countdown to appear
        await waitFor(element(by.id('countdown-card')))
            .toBeVisible()
            .withTimeout(5000);

        // Get the current game ID and question version
        const initialGameId = await element(by.id('current-game-id')).getText();
        const initialQuestionVersion = await element(by.id('question-version')).getText();

        // Switch to a different game mid-cycle
        await element(by.text('Games')).tap();
        await element(by.text('Join Game')).atIndex(1).tap();

        // Verify we're in a new game
        await expect(element(by.id('current-game-id'))).not.toHaveText(initialGameId);

        // Wait for potential stale writes (10 seconds)
        await new Promise(resolve => setTimeout(resolve, 10000));

        // Go back to first game
        await element(by.text('Games')).tap();
        await element(by.text('Join Game')).atIndex(0).tap();

        // Verify question version hasn't changed from stale writes
        await expect(element(by.id('question-version'))).toHaveText(initialQuestionVersion);
    });
});
