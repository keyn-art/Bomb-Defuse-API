const { Router } = require('express');
const controller = require('../controllers/question.controller');
const rules = require('../validators/question.validator');
const validate = require('../middlewares/validate');

// mergeParams lets this router see :id of /question-sets/:id/questions.
// The guard (HOST or ADMIN) is already applied by question-set.routes.js.
const router = Router({ mergeParams: true });

router.get('/', rules.listRules, validate, controller.list);
router.post('/', rules.createRules, validate, controller.create);
router.patch('/:questionId', rules.updateRules, validate, controller.update);
router.delete('/:questionId', rules.questionParams, validate, controller.remove);

module.exports = router;