import { httpClient, HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { clockifyAuth } from '../../index';
import { BASE_URL } from '../common';

export const createTaskAction = createAction({
	auth: clockifyAuth,
	name: 'create-task',
	displayName: 'Create Task',
	description: 'Creates a new in a specific project.',
	props: {
		workspaceId: Property.Dropdown({
			displayName: 'Workspace',
			refreshers: [],
			required: true,
			options: async ({ auth }) => {
				if (!auth) {
					return {
						disabled: true,
						options: [],
						placeholder: 'Please connect your account first.',
					};
				}

				const response = await httpClient.sendRequest<{ id: string; name: string }[]>({
					method: HttpMethod.GET,
					url: BASE_URL + '/workspaces',
					headers: {
						'X-Api-Key': auth as string,
					},
				});

				return {
					disabled: false,
					options: response.body.map((workspace) => ({
						label: workspace.name,
						value: workspace.id,
					})),
				};
			},
		}),
		projectId: Property.Dropdown({
			displayName: 'Project',
			refreshers: ['workspaceId'],
			required: true,
			options: async ({ auth, workspaceId }) => {
				if (!auth || !workspaceId) {
					return {
						disabled: true,
						options: [],
						placeholder: 'Please connect your account first.',
					};
				}

				const response = await httpClient.sendRequest<{ id: string; name: string }[]>({
					method: HttpMethod.GET,
					url: BASE_URL + `/workspaces/${workspaceId}/projects`,
					headers: {
						'X-Api-Key': auth as string,
					},
				});

				return {
					disabled: false,
					options: response.body.map((project) => ({
						label: project.name,
						value: project.id,
					})),
				};
			},
		}),
		name: Property.ShortText({
			displayName: 'Task Name',
			required: true,
		}),
		status: Property.StaticDropdown({
			displayName: 'Status',
			required: false,
			options: {
				disabled: false,
				options: [
					{
						label: 'Active',
						value: 'ACTIVE',
					},
					{
						label: 'Done',
						value: 'DONE',
					},
					{
						label: 'All',
						value: 'ALL',
					},
				],
			},
		}),
		assigneeIds: Property.MultiSelectDropdown({
			displayName: 'Assignee',
			refreshers: ['workspaceId'],
			required: false,
			options: async ({ auth, workspaceId }) => {
				if (!auth || !workspaceId) {
					return {
						disabled: true,
						options: [],
						placeholder: 'Please connect your account first.',
					};
				}

				const response = await httpClient.sendRequest<{ id: string; email: string }[]>({
					method: HttpMethod.GET,
					url: BASE_URL + `/workspaces/${workspaceId}/users`,
					headers: {
						'X-Api-Key': auth as string,
					},
				});

				return {
					disabled: false,
					options: response.body.map((user) => ({
						label: user.email,
						value: user.id,
					})),
				};
			},
		}),
	},
	async run(context) {
		const { workspaceId, projectId, name, status } = context.propsValue;
		const assigneeIds = context.propsValue.assigneeIds ?? [];

		const response = await httpClient.sendRequest({
			method: HttpMethod.POST,
			url: BASE_URL + `/workspaces/${workspaceId}/projects/${projectId}/tasks`,
			headers: {
				'X-Api-Key': context.auth as string,
			},
			body: {
				name,
				status,
				assigneeIds,
			},
		});

		return response.body;
	},
});
